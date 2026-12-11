import type { ReactNode } from 'react';
import { LayersThumb, SceneThumb } from './Thumbs';

/** 章ごとの絵（ホームの一覧と導入記事で使う） */
export const THUMBS: Record<string, ReactNode> = {
  overview: <SceneThumb stage={5} crop={[1000, 700, 2000]} />,
  industry: <LayersThumb />,
  stages: <SceneThumb stage={4} crop={[950, 760, 1500]} />,
  people: <SceneThumb stage={6} crop={[820, 800, 900]} />,
  me: <SceneThumb stage={5} crop={[820, 1000, 600]} />,
  goods: <SceneThumb stage={5} crop={[330, 1100, 700]} />,
  safety: <SceneThumb stage={4} crop={[1250, 560, 600]} />,
  rules: <LayersThumb money />,
};
