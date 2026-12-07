import type { Pt } from '@/lib/trip';

export type RouteMapProps = {
  start: Pt & { label: string };
  stops: (Pt & { label: string; dogs: string })[];
  end: Pt & { label: string };
  // Strassenverlauf von Google (kodiert), sonst gerade Linien
  line: string | null;
};
