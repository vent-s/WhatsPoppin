import { University } from '../../types/map';

export const UNIVERSITY_CONFIGS: Record<string, University> = {
  'ut-austin': {
    id: 'ut-austin',
    name: 'University of Texas at Austin',
    shortName: 'UT Austin',
    domains: ['utexas.edu', 'austin.utexas.edu'],
    location: {
      latitude: 30.2849,
      longitude: -97.7341
    },
    bounds: {
      north: 30.2950,
      south: 30.2750,
      east: -97.7250,
      west: -97.7450
    },
    theme: {
      primary: '#bf5700', // UT Orange
      secondary: '#333f48', // Dark Gray
      accent: '#005f86', // UT Blue
      mapStyle: 'light'
    },
    mapConfig: {
      defaultZoom: 15,
      minZoom: 13,
      maxZoom: 20,
      tilesets: {
        campus: 'mapbox://mapbox.satellite',
        buildings: 'ut-austin-buildings-v1',
        parking: 'ut-austin-parking-v1',
        walkways: 'ut-austin-walkways-v1'
      },
      offlineConfig: {
        enabled: true,
        maxZoom: 17,
        tileSizeLimit: 100 // 100MB
      }
    }
  },
  'ut-dallas': {
    id: 'ut-dallas',
    name: 'University of Texas at Dallas',
    shortName: 'UT Dallas',
    domains: ['utdallas.edu'],
    location: {
      latitude: 32.9857,
      longitude: -96.7501
    },
    bounds: {
      north: 32.9920,
      south: 32.9790,
      east: -96.7430,
      west: -96.7570
    },
    theme: {
      primary: '#c75b12', // UTD Orange
      secondary: '#0039a6', // UTD Blue
      accent: '#00a651', // UTD Green
      mapStyle: 'light'
    },
    mapConfig: {
      defaultZoom: 15,
      minZoom: 13,
      maxZoom: 20,
      tilesets: {
        campus: 'mapbox://mapbox.satellite',
        buildings: 'ut-dallas-buildings-v1',
        parking: 'ut-dallas-parking-v1',
        walkways: 'ut-dallas-walkways-v1'
      },
      offlineConfig: {
        enabled: true,
        maxZoom: 17,
        tileSizeLimit: 100
      }
    }
  },
  'ut-san-antonio': {
    id: 'ut-san-antonio',
    name: 'University of Texas at San Antonio',
    shortName: 'UTSA',
    domains: ['utsa.edu'],
    location: {
      latitude: 29.5841,
      longitude: -98.6170
    },
    bounds: {
      north: 29.5900,
      south: 29.5780,
      east: -98.6100,
      west: -98.6240
    },
    theme: {
      primary: '#f15a22', // UTSA Orange
      secondary: '#0c2340', // UTSA Navy
      accent: '#8a8b8c', // UTSA Gray
      mapStyle: 'light'
    },
    mapConfig: {
      defaultZoom: 15,
      minZoom: 13,
      maxZoom: 20,
      tilesets: {
        campus: 'mapbox://mapbox.satellite',
        buildings: 'ut-san-antonio-buildings-v1',
        parking: 'ut-san-antonio-parking-v1',
        walkways: 'ut-san-antonio-walkways-v1'
      },
      offlineConfig: {
        enabled: true,
        maxZoom: 17,
        tileSizeLimit: 100
      }
    }
  }
};

export class UniversityConfigService {
  private static instance: UniversityConfigService;
  private universities: Map<string, University> = new Map();

  private constructor() {
    this.loadUniversities();
  }

  public static getInstance(): UniversityConfigService {
    if (!UniversityConfigService.instance) {
      UniversityConfigService.instance = new UniversityConfigService();
    }
    return UniversityConfigService.instance;
  }

  private loadUniversities(): void {
    Object.values(UNIVERSITY_CONFIGS).forEach(university => {
      this.universities.set(university.id, university);
    });
  }

  public getUniversity(id: string): University | undefined {
    return this.universities.get(id);
  }

  public getAllUniversities(): University[] {
    return Array.from(this.universities.values());
  }

  public getUniversityByDomain(domain: string): University | undefined {
    return Array.from(this.universities.values()).find(university =>
      university.domains.some(d => domain.endsWith(d))
    );
  }

  public getUniversitiesInRegion(bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  }): University[] {
    return Array.from(this.universities.values()).filter(university => {
      const { latitude, longitude } = university.location;
      return (
        latitude >= bounds.south &&
        latitude <= bounds.north &&
        longitude >= bounds.west &&
        longitude <= bounds.east
      );
    });
  }

  public getUniversitiesWithinRadius(
    center: { latitude: number; longitude: number },
    radiusKm: number
  ): University[] {
    return Array.from(this.universities.values()).filter(university => {
      const distance = this.calculateDistance(center, university.location);
      return distance <= radiusKm;
    });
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

  public updateUniversity(university: University): void {
    this.universities.set(university.id, university);
  }

  public addUniversity(university: University): void {
    this.universities.set(university.id, university);
  }

  public removeUniversity(id: string): boolean {
    return this.universities.delete(id);
  }
}