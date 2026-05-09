$ErrorActionPreference = "Stop"

function Escape-Xml([string]$text) {
  if ($null -eq $text) { return "" }
  $escaped = [System.Security.SecurityElement]::Escape($text)
  if ($null -eq $escaped) { return "" }
  return $escaped
}

function Para([string]$style, [string]$text) {
  $t = Escape-Xml $text
  if ([string]::IsNullOrWhiteSpace($style)) {
    return "<w:p><w:r><w:t>$t</w:t></w:r></w:p>"
  }
  return "<w:p><w:pPr><w:pStyle w:val=""$style""/></w:pPr><w:r><w:t>$t</w:t></w:r></w:p>"
}

function Blank() {
  return "<w:p/>"
}

function Try-ReadUtf8([string]$path) {
  if (!(Test-Path $path)) { return $null }
  return Get-Content -Raw -Encoding UTF8 $path
}

function Get-PrismaSchemaSummary([string]$schemaText) {
  if ([string]::IsNullOrWhiteSpace($schemaText)) { return @() }
  $models = New-Object System.Collections.Generic.List[object]
  $m = [regex]::Matches($schemaText, '(?s)model\\s+(?<name>[A-Za-z0-9_]+)\\s*\\{(?<body>.*?)\\}')
  foreach ($mm in $m) {
    $name = $mm.Groups["name"].Value
    $body = $mm.Groups["body"].Value
    $fields = @()
    foreach ($line in ($body -split "\\r?\\n")) {
      $t = $line.Trim()
      if ($t -eq "" -or $t.StartsWith("//") -or $t.StartsWith("@@")) { continue }
      # 字段行形如：fieldName Type ...，跳过纯关系数组字段（如 defects Defect[]）
      $fm = [regex]::Match($t, '^(?<fname>[A-Za-z_][A-Za-z0-9_]*)\\s+(?<ftype>[A-Za-z0-9_\\[\\]\\?]+)\\b')
      if (!$fm.Success) { continue }
      $fname = $fm.Groups["fname"].Value
      $ftype = $fm.Groups["ftype"].Value
      if ($ftype.EndsWith("[]")) {
        continue
      }
      $fields += ("{0}:{1}" -f $fname, $ftype)
      if ($fields.Count -ge 10) { break }
    }
    $models.Add([pscustomobject]@{ Name = $name; Fields = $fields })
  }
  return $models
}

$root = Split-Path -Parent $PSScriptRoot
$templateDocx = Join-Path $root "mb.docx"
if (!(Test-Path $templateDocx)) {
  throw "未找到模板文件：$templateDocx"
}

$tmp = Join-Path $root "_tmp_rz_doc"
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }

$zip = Join-Path $root "_tmp_rz_doc.zip"
Copy-Item -Force $templateDocx $zip
Expand-Archive -Force $zip $tmp
Remove-Item -Force $zip

$templateXmlPath = Join-Path $tmp "word\\document.xml"
$templateXml = Get-Content -Raw -Encoding UTF8 $templateXmlPath

$headerMatch = [regex]::Match($templateXml, '(?s)^(?<h>.*?<w:body>)')
if (!$headerMatch.Success) { throw "模板 document.xml 解析失败：找不到 <w:body>" }
$header = $headerMatch.Groups["h"].Value

$sectMatch = [regex]::Match($templateXml, '(?s)<w:sectPr.*?</w:sectPr>')
if (!$sectMatch.Success) { throw "模板 document.xml 解析失败：找不到 <w:sectPr>" }
$sectPr = $sectMatch.Value

# 移除页眉引用，避免模板系统名称出现在页眉
$sectPr = [regex]::Replace($sectPr, '(?s)<w:headerReference[^>]*/>', '')

$paras = New-Object System.Collections.Generic.List[string]

$today = Get-Date
$dateText = $today.ToString("yyyy年MM月dd日")

# 读取项目真实信息（用于材料“可验真”）
$composePath = Join-Path $root "docker-compose.yml"
$composeText = Try-ReadUtf8 $composePath
$schemaPath = Join-Path $root "backend\\prisma\\schema.prisma"
$schemaText = Try-ReadUtf8 $schemaPath
$schemaModels = Get-PrismaSchemaSummary $schemaText

# 封面（尽量少字）
$paras.Add((Blank))
$paras.Add((Para "a5" "高压海缆3D轮廓缺陷测量与检测系统"))
$paras.Add((Para "a5" "软著材料说明书"))
$paras.Add((Para "a5" "版本：V1.0"))
$paras.Add((Para "a5" "日期：$dateText"))
$paras.Add((Para "a5" "编写单位：项目组"))
$paras.Add((Blank))

# 一级标题：系统概述
$paras.Add((Para "1" "系统概述"))
$paras.Add((Para "" "本文档用于说明本系统的主要用途和基本操作方式，便于项目交付、现场演示和后续培训。"))
$paras.Add((Para "" "系统围绕海缆外表面检测场景设计，重点解决三件事：接收三维文件、形成可管理的检测记录、把自动检测与人工补充结果汇总到同一条业务链路中。"))
$paras.Add((Para "" "在日常使用中，操作人员通常先上传三维文件，再查看系统生成的检测结果；如果需要补充说明，可继续在详情页手动标注缺陷，最后查看统计和报告。"))

$paras.Add((Para "2" "运行环境"))
$paras.Add((Para "" "系统采用容器化部署方式，项目启动时会同时拉起页面服务、业务服务和数据库服务，不依赖本地额外安装完整的前后端运行环境。"))
$paras.Add((Para "" "页面部分负责录入、查询和三维展示，业务服务负责登录、上传、检测、统计和报告输出，数据库负责保存检测记录及缺陷信息。默认访问地址为前端 3000 端口，后端接口服务运行在 8000 端口。"))

$paras.Add((Para "2" "业务过程"))
$paras.Add((Para "" "用户上传 PLY 或 STL 文件后，系统先保存原始文件，再生成一条检测记录。对于 PLY 点云数据，用户还可以在列表页直接触发自动检测，由系统识别异常位置并生成缺陷结果。"))
$paras.Add((Para "" "如果自动结果还不够完整，用户可以进入详情页，在3D模型上拾取坐标并补充人工缺陷。最终的缺陷列表、类型统计和报告内容都来自同一套业务数据。"))
$paras.Add((Para "" "上传文件统一保存在容器目录 /data/uploads，并通过数据卷持续保留。"))

$paras.Add((Para "2" "项目组成"))
$paras.Add((Para "" "项目根目录提供统一编排文件，用于组织数据库、后端服务和前端服务。后端代码负责业务处理和数据库访问，前端代码负责数据管理页面、统计页面和3D查看页面。"))
$paras.Add((Para "" "系统当前已内置演示账号与演示数据，启动后可以直接查看样例记录并进行检测、标注和报告查看。"))

if ($composeText) {
  $paras.Add((Para "2" "部署关系"))
  $paras.Add((Para "" "数据库服务名称为 db，后端服务名称为 backend，前端服务名称为 frontend。前端通过反向代理访问后端接口，后端通过服务名连接数据库。"))
}

# 一级标题：登录页面
$paras.Add((Para "1" "登录页面"))
$paras.Add((Para "" "打开系统首页后，输入账号和密码即可登录。系统内置两个演示账号：管理员 admin / 123456，工程师 engineer / 123456。"))

# 一级标题：系统菜单
$paras.Add((Para "1" "系统菜单"))
$paras.Add((Para "" "系统当前以检测数据管理为主入口。用户既可以在列表页完成上传、检测、统计和删除操作，也可以进入详情页查看3D模型、管理缺陷并打开报告。"))
$paras.Add((Para "" "列表页偏向批量浏览和管理，详情页偏向单条记录处理，两者共同构成日常使用流程。"))

# 一级标题：功能说明（沿用模板的“功能说明”结构）
$paras.Add((Para "1" "高压海缆3D缺陷检测系统功能说明"))

# 二级：检测数据管理
$paras.Add((Para "2" "检测数据管理"))
$paras.Add((Para "3" "上传检测数据"))
$paras.Add((Para "" "上传功能用于建立新的检测记录。操作时填写电缆编号，必要时补充位置说明，然后选择三维文件提交即可。系统接收文件后，会同时保存文件本身和对应业务信息，并在列表中新增一条记录。"))
$paras.Add((Para "" "当前支持的文件类型为 .ply 和 .stl，单个文件大小限制为 50MB。"))

$paras.Add((Para "3" "自动检测（仅PLY）"))
$paras.Add((Para "" "自动检测主要用于点云文件。系统会读取当前记录中的 PLY 数据，对几何偏差较明显的点位进行筛选，并把结果作为自动缺陷保存下来。若同一条记录重复执行检测，旧的自动结果会先被替换，以保持结果一致。"))

$paras.Add((Para "3" "缺陷类型统计"))
$paras.Add((Para "" "统计区域位于列表页上方，用于汇总当前范围内不同缺陷类型的数量。用户按电缆编号筛选时，统计数据会与记录列表一起更新，便于快速了解问题分布。"))

$paras.Add((Para "3" "查看详情"))
$paras.Add((Para "" "每条记录都可以进入详情页继续处理。在详情页中，基础信息、三维模型和缺陷列表会同时显示，方便用户边看模型边核对缺陷内容。"))

$paras.Add((Para "3" "删除检测记录（管理员）"))
$paras.Add((Para "" "删除记录属于管理员操作。系统在执行删除前会给出确认提示，确认后会一起清理该条记录对应的文件和缺陷数据，避免残留无效内容。"))

# 二级：3D可视化与标注
$paras.Add((Para "2" "3D可视化与标注"))
$paras.Add((Para "3" "3D查看操作"))
$paras.Add((Para "" "详情页中的三维视图支持基础交互。用户可以旋转模型、缩放视图，也可以在模型表面拾取坐标，用于后续补充缺陷位置。"))

$paras.Add((Para "3" "新增缺陷标注"))
$paras.Add((Para "" "人工标注用于补充自动检测未覆盖的情况。新增标注时，需要填写缺陷类型、严重等级和坐标信息；如果前面已经在模型上拾取了位置，表单会直接带入对应坐标。保存后，该缺陷会立即出现在列表中。"))

$paras.Add((Para "3" "删除缺陷标注"))
$paras.Add((Para "" "缺陷删除遵循权限控制。工程师只能处理自己创建的缺陷，管理员可以处理全部缺陷。系统在删除前仍会进行二次确认，以减少误操作。"))

# 二级：报告生成
$paras.Add((Para "2" "报告生成"))
$paras.Add((Para "" "报告功能用于查看当前检测记录的汇总结果。打开后会展示电缆编号、位置、文件信息和缺陷列表等内容，便于项目留档、内部沟通或后续打印。"))

# 二级：用户权限管理
$paras.Add((Para "2" "用户权限管理"))
$paras.Add((Para "" "系统区分管理员和工程师两类用户。管理员负责整体数据管理，工程师负责日常上传、查看和维护本人新增的缺陷。登录成功后，系统会维持当前登录状态，便于继续完成后续操作。"))

# 二级：数据结构（简要）
$paras.Add((Para "2" "数据结构"))
$paras.Add((Para "" "系统内部主要围绕三类数据展开：用户信息、检测记录和缺陷信息。检测记录承接每次上传的业务对象，缺陷信息描述自动识别或人工补充的异常点位，用户信息用于完成权限区分和操作追踪。"))
$idx = 1
foreach ($m in $schemaModels) {
  $fieldsText = ($m.Fields -join "，")
  if ($fieldsText.Length -gt 0) {
    $paras.Add((Para "" ("{0}）{1}：{2}" -f $idx, $m.Name, $fieldsText)))
  } else {
    $paras.Add((Para "" ("{0}）{1}" -f $idx, $m.Name)))
  }
  $idx++
  if ($idx -gt 4) { break }
}

# 二级：接口清单（简要）
$paras.Add((Para "2" "接口说明"))
$paras.Add((Para "" "登录页需要校验账号密码，列表页需要读取检测记录和统计结果，详情页需要保存人工标注并打开报告，因此系统在这些位置都安排了对应的数据处理能力。"))
$paras.Add((Para "" "对使用人员来说，这些过程都已经放进页面按钮和表单里，按页面流程操作即可完成，不需要单独处理后台内容。"))

$paras.Add((Para "2" "异常处理"))
$paras.Add((Para "" "系统对常见异常情况做了基本处理，例如网络短时中断、上传文件格式不符合要求，或者表单信息漏填。"))
$paras.Add((Para "" "出现这些情况时，页面会直接给出提示，方便用户修改后继续提交，当前页面内容不会被清空。"))

# 二级：典型操作流程
$paras.Add((Para "2" "典型操作流程"))
$paras.Add((Para "" "日常使用时，一般先登录系统，再上传三维文件，随后在列表页执行自动检测。"))
$paras.Add((Para "" "检测完成后进入详情页查看模型和缺陷结果；如果需要补充说明，可继续新增人工标注，最后查看统计信息和检测报告。"))

# 二级：界面截图（占位）
$paras.Add((Para "2" "界面截图（占位）"))
$paras.Add((Para "" "说明书后续可补充登录页面、检测列表页、统计区域、3D详情页和报告页截图，以便对系统页面进行直观说明。"))

# 二级：运行方式（容器化一键启动）
$paras.Add((Para "2" "运行方式"))
$paras.Add((Para "" "项目部署时，在根目录执行 docker compose up --build 即可启动整套服务。"))
$paras.Add((Para "" "待启动完成后可直接通过浏览器访问页面；如果需要确认后端状态，可查看健康检查地址。"))

$newXml = $header + ($paras -join "") + $sectPr + "</w:body></w:document>"
Set-Content -Encoding UTF8 -NoNewline -Path $templateXmlPath -Value $newXml

$outZip = Join-Path $root "高压海缆3D缺陷检测系统_软著材料说明书.zip"
if (Test-Path $outZip) { Remove-Item -Force $outZip }
Compress-Archive -Path (Join-Path $tmp "*") -DestinationPath $outZip -Force

$outDocx = Join-Path $root "高压海缆3D缺陷检测系统_软著材料说明书.docx"
if (Test-Path $outDocx) { Remove-Item -Force $outDocx }
Move-Item -Force $outZip $outDocx

Write-Host "已生成：" $outDocx
