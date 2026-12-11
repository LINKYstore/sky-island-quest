import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Vector3 } from 'three';
import { createBuilding, type Building, type BuildingBlueprint } from '../utils/buildingPipeline';

type Props = {
  blueprint: BuildingBlueprint;
  player: Vector3;
  companion?: Vector3;
  onDoor?: () => void;
  onBuilding?: (building: Building | null) => void;
};

export function WalkInBuilding({ blueprint, player, companion, onDoor, onBuilding }: Props) {
  const active = useRef<Building | null>(null);
  const scene = useThree(state => state.scene);
  useEffect(() => {
    const building = createBuilding(blueprint, onDoor);
    scene.add(building.root);
    building.root.updateWorldMatrix(true, true);
    active.current = building;
    onBuilding?.(building);
    return () => {
      active.current = null;
      building.dispose();
      onBuilding?.(null);
    };
  }, [scene, blueprint, onDoor, onBuilding]);
  useFrame(({ clock, camera }, dt) => {
    active.current?.update(clock.elapsedTime, dt, player, camera.position, companion);
  });
  return null;
}
