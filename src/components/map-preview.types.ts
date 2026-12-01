export type MapPreviewProps = {
  compact?: boolean;
  latitude?: number;
  longitude?: number;
  markerTitle?: string;
  interactive?: boolean;
  badgeLabel?: string;
};

export const defaultMapCoordinate = {
  latitude: 23.588,
  longitude: 58.3829,
};
