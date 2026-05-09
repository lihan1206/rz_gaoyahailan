import React from "react";
import { Button, Result } from "antd";

export function ErrorFallback() {
  return (
    <div style={{ padding: 24 }}>
      <Result
        status="error"
        title="页面发生错误"
        subTitle="系统已捕获异常，你可以刷新页面重试。"
        extra={[
          <Button key="reload" type="primary" onClick={() => window.location.reload()}>
            刷新页面
          </Button>,
        ]}
      />
    </div>
  );
}

