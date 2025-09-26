export interface University {
  id: string;
  name: string;
  shortName: string;
  domains: string[];
  location: {
    latitude: number;
    longitude: number;
  };
  bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  theme: UniversityTheme;
  mapConfig: CampusMapConfig;
}

export interface UniversityTheme {
  primary: string;
  secondary: string;
  accent: string;
  mapStyle: 'light' | 'dark' | 'satellite' | 'custom';
  customStyleUrl?: string;
}

export interface CampusMapConfig {
  defaultZoom: number;
  minZoom: number;
  maxZoom: number;
  tilesets: {
    campus: string;
    buildings: string;
    parking: string;
    walkways: string;
  };
  offlineConfig: {
    enabled: boolean;
    maxZoom: number;
    tileSizeLimit: number; // MB
  };
}

export interface EventLocation {
  id: string;
  name: string;
  type: 'building' | 'outdoor' | 'parking' | 'dining' | 'recreation' | 'other';
  coordinates: {
    latitude: number;
    longitude: number;
  };
  address?: string;
  universityId: string;
  buildingCode?: string;
  capacity?: number;
  isVerified: boolean;
  amenities: string[];
}

export interface EventMarker {
  id: string;
  eventId: string;
  location: EventLocation;
  status: 'live' | 'upcoming' | 'ended' | 'cancelled';
  attendeeCount: number;
  popularity: number;
  startTime: Date;
  endTime?: Date;
  title: string;
  category: string;
  universityId: string;
}

export interface MapCluster {
  id: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  eventCount: number;
  averagePopularity: number;
  radius: number;
  universityId: string;
}

export interface HeatmapData {
  coordinates: [number, number];
  intensity: number;
  universityId: string;
  timestamp: Date;
}

export interface MapFilters {
  universityIds: string[];
  categories: string[];
  timeRange: {
    start: Date;
    end: Date;
  };
  status: ('live' | 'upcoming' | 'ended' | 'cancelled')[];
  distanceRadius?: {
    center: {
      latitude: number;
      longitude: number;
    };
    radiusKm: number;
  };
  crossCampusEnabled: boolean;
}

export interface MapViewState {
  longitude: number;
  latitude: number;
  zoom: number;
  bearing: number;
  pitch: number;
  transitionDuration?: number;
}

export interface OfflineTileCache {
  universityId: string;
  zoom: number;
  tiles: Array<{
    x: number;
    y: number;
    z: number;
    url: string;
    data: ArrayBuffer;
    lastUpdated: Date;
  }>;
  totalSize: number; // bytes
  maxSize: number; // bytes
}