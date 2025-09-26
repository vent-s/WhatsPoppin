import { OfflineTileCache, University } from '../../types/map';

export class OfflineCacheService {
  private static instance: OfflineCacheService;
  private dbName = 'whatsPoppin_mapCache';
  private dbVersion = 1;
  private db: IDBDatabase | null = null;

  private constructor() {
    this.initDatabase();
  }

  public static getInstance(): OfflineCacheService {
    if (!OfflineCacheService.instance) {
      OfflineCacheService.instance = new OfflineCacheService();
    }
    return OfflineCacheService.instance;
  }

  private async initDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        if (!db.objectStoreNames.contains('tiles')) {
          const tileStore = db.createObjectStore('tiles', { keyPath: 'id' });
          tileStore.createIndex('universityId', 'universityId', { unique: false });
          tileStore.createIndex('zoom', 'zoom', { unique: false });
          tileStore.createIndex('lastUpdated', 'lastUpdated', { unique: false });
        }

        if (!db.objectStoreNames.contains('cacheMetadata')) {
          db.createObjectStore('cacheMetadata', { keyPath: 'universityId' });
        }
      };
    });
  }

  public async cacheTilesForUniversity(
    university: University,
    bounds: { north: number; south: number; east: number; west: number },
    maxZoom?: number
  ): Promise<void> {
    if (!this.db) await this.initDatabase();

    const cacheConfig = university.mapConfig.offlineConfig;
    if (!cacheConfig.enabled) return;

    const finalMaxZoom = Math.min(
      maxZoom || cacheConfig.maxZoom,
      cacheConfig.maxZoom
    );

    const tiles = this.generateTileList(bounds, university.mapConfig.minZoom, finalMaxZoom);
    const cacheData: OfflineTileCache = {
      universityId: university.id,
      zoom: finalMaxZoom,
      tiles: [],
      totalSize: 0,
      maxSize: cacheConfig.tileSizeLimit * 1024 * 1024 // Convert MB to bytes
    };

    for (const tile of tiles) {
      try {
        const tileData = await this.fetchTile(tile.url);
        if (cacheData.totalSize + tileData.byteLength <= cacheData.maxSize) {
          const tileInfo = {
            ...tile,
            data: tileData,
            lastUpdated: new Date()
          };
          cacheData.tiles.push(tileInfo);
          cacheData.totalSize += tileData.byteLength;

          await this.storeTile(university.id, tileInfo);
        } else {
          console.warn(`Cache size limit reached for ${university.name}`);
          break;
        }
      } catch (error) {
        console.error(`Failed to cache tile ${tile.url}:`, error);
      }
    }

    await this.updateCacheMetadata(cacheData);
  }

  private generateTileList(
    bounds: { north: number; south: number; east: number; west: number },
    minZoom: number,
    maxZoom: number
  ): Array<{ x: number; y: number; z: number; url: string }> {
    const tiles: Array<{ x: number; y: number; z: number; url: string }> = [];

    for (let z = minZoom; z <= maxZoom; z++) {
      const minTileX = Math.floor(this.lon2tile(bounds.west, z));
      const maxTileX = Math.floor(this.lon2tile(bounds.east, z));
      const minTileY = Math.floor(this.lat2tile(bounds.north, z));
      const maxTileY = Math.floor(this.lat2tile(bounds.south, z));

      for (let x = minTileX; x <= maxTileX; x++) {
        for (let y = minTileY; y <= maxTileY; y++) {
          tiles.push({
            x,
            y,
            z,
            url: this.getTileUrl(x, y, z)
          });
        }
      }
    }

    return tiles;
  }

  private lon2tile(lon: number, zoom: number): number {
    return ((lon + 180) / 360) * Math.pow(2, zoom);
  }

  private lat2tile(lat: number, zoom: number): number {
    return (
      ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) *
      Math.pow(2, zoom)
    );
  }

  private getTileUrl(x: number, y: number, z: number): string {
    // This should be configurable per university
    const accessToken = process.env.REACT_APP_MAPBOX_TOKEN || '';
    return `https://api.mapbox.com/styles/v1/mapbox/streets-v11/tiles/256/${z}/${x}/${y}@2x?access_token=${accessToken}`;
  }

  private async fetchTile(url: string): Promise<ArrayBuffer> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch tile: ${response.statusText}`);
    }
    return response.arrayBuffer();
  }

  private async storeTile(
    universityId: string,
    tile: {
      x: number;
      y: number;
      z: number;
      url: string;
      data: ArrayBuffer;
      lastUpdated: Date;
    }
  ): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['tiles'], 'readwrite');
      const store = transaction.objectStore('tiles');

      const tileData = {
        id: `${universityId}_${tile.z}_${tile.x}_${tile.y}`,
        universityId,
        x: tile.x,
        y: tile.y,
        z: tile.z,
        url: tile.url,
        data: tile.data,
        lastUpdated: tile.lastUpdated
      };

      const request = store.put(tileData);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private async updateCacheMetadata(cacheData: OfflineTileCache): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cacheMetadata'], 'readwrite');
      const store = transaction.objectStore('cacheMetadata');

      const metadata = {
        universityId: cacheData.universityId,
        totalSize: cacheData.totalSize,
        maxSize: cacheData.maxSize,
        tileCount: cacheData.tiles.length,
        lastUpdated: new Date()
      };

      const request = store.put(metadata);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  public async getCachedTile(
    universityId: string,
    x: number,
    y: number,
    z: number
  ): Promise<ArrayBuffer | null> {
    if (!this.db) await this.initDatabase();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['tiles'], 'readonly');
      const store = transaction.objectStore('tiles');

      const request = store.get(`${universityId}_${z}_${x}_${y}`);
      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? result.data : null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  public async getCacheMetadata(universityId: string): Promise<any> {
    if (!this.db) await this.initDatabase();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cacheMetadata'], 'readonly');
      const store = transaction.objectStore('cacheMetadata');

      const request = store.get(universityId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  public async clearCache(universityId?: string): Promise<void> {
    if (!this.db) await this.initDatabase();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['tiles', 'cacheMetadata'], 'readwrite');

      if (universityId) {
        const tileStore = transaction.objectStore('tiles');
        const metadataStore = transaction.objectStore('cacheMetadata');

        const tileIndex = tileStore.index('universityId');
        const tileRequest = tileIndex.openCursor(IDBKeyRange.only(universityId));

        tileRequest.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest).result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };

        metadataStore.delete(universityId);
      } else {
        const tileStore = transaction.objectStore('tiles');
        const metadataStore = transaction.objectStore('cacheMetadata');

        tileStore.clear();
        metadataStore.clear();
      }

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  public async getAllCacheMetadata(): Promise<any[]> {
    if (!this.db) await this.initDatabase();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['cacheMetadata'], 'readonly');
      const store = transaction.objectStore('cacheMetadata');

      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}