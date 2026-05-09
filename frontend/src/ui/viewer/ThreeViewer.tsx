import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Spin } from "antd";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

import { getToken } from "../lib/authToken";

type Props = {
  fileUrl: string;
  fileType: string;
  onPickPoint: (p: { x: number; y: number; z: number }) => void;
};

export function ThreeViewer({ fileUrl, fileType, onPickPoint }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canLoad = useMemo(() => ["ply", "stl"].includes(String(fileType || "").toLowerCase()), [fileType]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !canLoad) return;

    setLoading(true);
    setError(null);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b1220");

    const camera = new THREE.PerspectiveCamera(60, mount.clientWidth / mount.clientHeight, 0.01, 2000);
    camera.position.set(2.6, 2.2, 2.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.innerHTML = "";
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    const light1 = new THREE.DirectionalLight(0xffffff, 1.0);
    light1.position.set(3, 4, 5);
    scene.add(light1);
    scene.add(new THREE.AmbientLight(0xffffff, 0.4));

    const grid = new THREE.GridHelper(8, 20, 0x2a3552, 0x1f2a44);
    (grid.material as any).opacity = 0.35;
    (grid.material as any).transparent = true;
    scene.add(grid);

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const pickTargets: THREE.Object3D[] = [];
    let objectUrl: string | null = null;

    function onResize() {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    }

    function onClick(ev: MouseEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -(((ev.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(pickTargets, true);
      const p = intersects[0]?.point;
      if (!p) return;
      onPickPoint({ x: p.x, y: p.y, z: p.z });
    }

    window.addEventListener("resize", onResize);
    renderer.domElement.addEventListener("click", onClick);

    async function load() {
      try {
        const token = getToken();
        if (!token) {
          setError("登录状态已失效，请重新登录后再查看模型");
          return;
        }

        const response = await fetch(fileUrl, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          const message = response.status === 401 ? "没有权限读取模型文件，请重新登录" : "模型文件读取失败";
          throw new Error(message);
        }

        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        const lower = String(fileType || "").toLowerCase();
        if (lower === "ply") {
          const loader = new PLYLoader();
          const geo = await loader.loadAsync(objectUrl);
          geo.computeVertexNormals();
          const mat = new THREE.PointsMaterial({ size: 0.02, color: 0x93c5fd });
          const pts = new THREE.Points(geo, mat);
          scene.add(pts);
          pickTargets.push(pts);

          const box = new THREE.Box3().setFromObject(pts);
          const size = box.getSize(new THREE.Vector3()).length();
          const center = box.getCenter(new THREE.Vector3());
          controls.target.copy(center);
          camera.position.copy(center.clone().add(new THREE.Vector3(size * 0.4, size * 0.3, size * 0.4)));
        } else if (lower === "stl") {
          const loader = new STLLoader();
          const geo = await loader.loadAsync(objectUrl);
          geo.computeVertexNormals();
          const mat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.1, roughness: 0.6 });
          const mesh = new THREE.Mesh(geo, mat);
          scene.add(mesh);
          pickTargets.push(mesh);

          const box = new THREE.Box3().setFromObject(mesh);
          const size = box.getSize(new THREE.Vector3()).length();
          const center = box.getCenter(new THREE.Vector3());
          controls.target.copy(center);
          camera.position.copy(center.clone().add(new THREE.Vector3(size * 0.6, size * 0.35, size * 0.6)));
        } else {
          setError("暂不支持该文件格式");
        }
      } catch (e: any) {
        setError(e?.message || "模型加载失败");
      } finally {
        setLoading(false);
      }
    }

    load();

    let raf = 0;
    function tick() {
      raf = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    }
    tick();

    return () => {
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("click", onClick);
      cancelAnimationFrame(raf);
      controls.dispose();
      renderer.dispose();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [canLoad, fileType, fileUrl, onPickPoint]);

  if (!canLoad) {
    return (
      <div style={{ height: "100%", display: "grid", placeItems: "center", padding: 16 }}>
        <Alert type="warning" message="无法加载模型" description="当前记录的文件格式不受支持。" showIcon />
      </div>
    );
  }

  return (
    <div style={{ height: "100%", position: "relative" }}>
      <div ref={mountRef} style={{ height: "100%" }} />
      {loading && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            background: "rgba(0,0,0,0.25)",
          }}
        >
          <Spin tip="模型加载中..." />
        </div>
      )}
      {error && (
        <div style={{ position: "absolute", left: 16, right: 16, bottom: 16 }}>
          <Alert type="error" message="加载失败" description={error} showIcon />
        </div>
      )}
    </div>
  );
}
