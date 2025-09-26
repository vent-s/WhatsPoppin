import mapboxgl from 'mapbox-gl';
import { University, MapViewState, MapFilters, EventMarker } from '../../types/map';
import { UniversityConfigService } from './universityConfig';
import { OfflineCacheService } from './offlineCache';

export class MapService {
  private static instance: MapService;
  private universityConfig: UniversityConfigService;
  private offlineCache: OfflineCacheService;
  private currentUniversity: University | null = null;
  private mapboxToken: string;

  private constructor() {
    this.universityConfig = UniversityConfigService.getInstance();
    this.offlineCache = OfflineCacheService.getInstance();
    this.mapboxToken = process.env.REACT_APP_MAPBOX_TOKEN || '';

    console.log('MapService constructor - Environment check:', {
      envToken: process.env.REACT_APP_MAPBOX_TOKEN?.substring(0, 20) + '...',
      savedToken: this.mapboxToken?.substring(0, 20) + '...',
      hasEnvToken: !!process.env.REACT_APP_MAPBOX_TOKEN,
      envTokenLength: process.env.REACT_APP_MAPBOX_TOKEN?.length,
    });

    if (this.mapboxToken) {
      mapboxgl.accessToken = this.mapboxToken;
    }
  }

  public static getInstance(): MapService {
    if (!MapService.instance) {
      MapService.instance = new MapService();
    }
    return MapService.instance;
  }

  public setCurrentUniversity(universityId: string): void {
    const university = this.universityConfig.getUniversity(universityId);
    if (university) {
      this.currentUniversity = university;
    } else {
      throw new Error(`University not found: ${universityId}`);
    }
  }

  public getCurrentUniversity(): University | null {
    return this.currentUniversity;
  }

  public getUniversityByDomain(domain: string): University | undefined {
    return this.universityConfig.getUniversityByDomain(domain);
  }

  public getAllUniversities(): University[] {
    return this.universityConfig.getAllUniversities();
  }

  public getInitialViewState(universityId?: string): MapViewState {
    const university = universityId
      ? this.universityConfig.getUniversity(universityId)
      : this.currentUniversity;

    if (!university) {
      // Default to UT Austin if no university specified
      const defaultUniversity = this.universityConfig.getUniversity('ut-austin');
      return {
        longitude: defaultUniversity?.location.longitude || -97.7341,
        latitude: defaultUniversity?.location.latitude || 30.2849,
        zoom: defaultUniversity?.mapConfig.defaultZoom || 15,
        bearing: 0,
        pitch: 0,
        transitionDuration: 1000
      };
    }

    return {
      longitude: university.location.longitude,
      latitude: university.location.latitude,
      zoom: university.mapConfig.defaultZoom,
      bearing: 0,
      pitch: 0,
      transitionDuration: 1000
    };
  }

  public getMapStyle(universityId?: string): string {
    const university = universityId
      ? this.universityConfig.getUniversity(universityId)
      : this.currentUniversity;

    if (!university) {
      return 'mapbox://styles/mapbox/light-v11';
    }

    const theme = university.theme;

    if (theme.customStyleUrl) {
      return theme.customStyleUrl;
    }

    switch (theme.mapStyle) {
      case 'light':
        return 'mapbox://styles/mapbox/light-v11';
      case 'dark':
        return 'mapbox://styles/mapbox/dark-v11';
      case 'satellite':
        return 'mapbox://styles/mapbox/satellite-streets-v12';
      default:
        return 'mapbox://styles/mapbox/light-v11';
    }
  }

  public getUniversityTheme(universityId?: string): {
    primary: string;
    secondary: string;
    accent: string;
  } {
    const university = universityId
      ? this.universityConfig.getUniversity(universityId)
      : this.currentUniversity;

    if (!university) {
      return {
        primary: '#bf5700',
        secondary: '#333f48',
        accent: '#005f86'
      };
    }

    return {
      primary: university.theme.primary,
      secondary: university.theme.secondary,
      accent: university.theme.accent
    };
  }

  public async cacheUniversityMap(universityId: string): Promise<void> {
    const university = this.universityConfig.getUniversity(universityId);
    if (!university) {
      throw new Error(`University not found: ${universityId}`);
    }

    if (!university.mapConfig.offlineConfig.enabled) {
      console.warn(`Offline caching disabled for ${university.name}`);
      return;
    }

    await this.offlineCache.cacheTilesForUniversity(university, university.bounds);
  }

  public async clearUniversityCache(universityId?: string): Promise<void> {
    await this.offlineCache.clearCache(universityId);
  }

  public async getCacheStatus(): Promise<Array<{
    universityId: string;
    name: string;
    cached: boolean;
    size: number;
    lastUpdated?: Date;
  }>> {
    const universities = this.universityConfig.getAllUniversities();
    const cacheMetadata = await this.offlineCache.getAllCacheMetadata();

    return universities.map(university => {
      const metadata = cacheMetadata.find(m => m.universityId === university.id);
      return {
        universityId: university.id,
        name: university.name,
        cached: !!metadata,
        size: metadata?.totalSize || 0,
        lastUpdated: metadata?.lastUpdated
      };
    });
  }

  public createEventMarkerStyle(event: EventMarker): any {
    const university = this.universityConfig.getUniversity(event.universityId);
    const theme = university?.theme || {
      primary: '#bf5700',
      secondary: '#333f48',
      accent: '#005f86'
    };

    let color = theme.primary;
    let size = 8;

    // Adjust color based on status
    switch (event.status) {
      case 'live':
        color = theme.accent;
        size = 12;
        break;
      case 'upcoming':
        color = theme.primary;
        size = 10;
        break;
      case 'ended':
        color = theme.secondary;
        size = 6;
        break;
      case 'cancelled':
        color = '#999999';
        size = 6;
        break;
    }

    // Adjust size based on popularity
    const popularityMultiplier = Math.min(event.popularity / 100, 2);
    size = Math.max(size * popularityMultiplier, 4);

    return {
      'circle-radius': size,
      'circle-color': color,
      'circle-stroke-width': 2,
      'circle-stroke-color': '#ffffff',
      'circle-opacity': event.status === 'live' ? 0.9 : 0.7
    };
  }

  public filterEventsByUniversity(
    events: EventMarker[],
    filters: MapFilters
  ): EventMarker[] {
    return events.filter(event => {
      // University filter
      if (filters.universityIds.length > 0 &&
          !filters.universityIds.includes(event.universityId)) {
        return false;
      }

      // Category filter
      if (filters.categories.length > 0 &&
          !filters.categories.includes(event.category)) {
        return false;
      }

      // Status filter
      if (filters.status.length > 0 &&
          !filters.status.includes(event.status)) {
        return false;
      }

      // Time range filter
      const eventTime = new Date(event.startTime);
      if (eventTime < filters.timeRange.start ||
          eventTime > filters.timeRange.end) {
        return false;
      }

      // Distance filter
      if (filters.distanceRadius) {
        const distance = this.calculateDistance(
          filters.distanceRadius.center,
          event.location.coordinates
        );
        if (distance > filters.distanceRadius.radiusKm) {
          return false;
        }
      }

      return true;
    });
  }

  public getUniversitiesInView(
    viewState: MapViewState,
    zoomThreshold: number = 10
  ): University[] {
    // Only show cross-campus universities when zoomed out
    if (viewState.zoom > zoomThreshold) {
      return this.currentUniversity ? [this.currentUniversity] : [];
    }

    // Calculate visible bounds based on viewport
    const bounds = this.calculateViewBounds(viewState);
    return this.universityConfig.getUniversitiesInRegion(bounds);
  }

  private calculateViewBounds(viewState: MapViewState): {
    north: number;
    south: number;
    east: number;
    west: number;
  } {
    // Rough calculation - in a real implementation, this would be more precise
    const zoomFactor = Math.pow(2, 15 - viewState.zoom);
    const latDelta = 0.01 * zoomFactor;
    const lonDelta = 0.01 * zoomFactor;

    return {
      north: viewState.latitude + latDelta,
      south: viewState.latitude - latDelta,
      east: viewState.longitude + lonDelta,
      west: viewState.longitude - lonDelta
    };
  }

  private calculateDistance(
    point1: { latitude: number; longitude: number },
    point2: { latitude: number; longitude: number }
  ): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(point2.latitude - point1.latitude);
    const dLon = this.toRadians(point2.longitude - point1.longitude);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(point1.latitude)) *
        Math.cos(this.toRadians(point2.latitude)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  public createClusterStyle(clusterSize: number, universityId?: string): any {
    const theme = this.getUniversityTheme(universityId);

    return {
      'circle-radius': Math.min(clusterSize * 2 + 10, 30),
      'circle-color': theme.primary,
      'circle-stroke-width': 2,
      'circle-stroke-color': '#ffffff',
      'circle-opacity': 0.8
    };
  }

  public validateMapboxToken(): boolean {
    console.log('MapService - Token validation:', {
      hasToken: !!this.mapboxToken,
      tokenLength: this.mapboxToken?.length,
      startsWithPk: this.mapboxToken?.startsWith('pk.'),
      tokenStart: this.mapboxToken?.substring(0, 20) + '...',
    });
    return !!this.mapboxToken && this.mapboxToken.startsWith('pk.');
  }
}