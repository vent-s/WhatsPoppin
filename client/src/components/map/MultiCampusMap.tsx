import React, { useEffect, useRef, useState, useCallback } from 'react';
import Map from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { MapService } from '../../services/map/mapService';
import { University, EventMarker, MapViewState, MapFilters } from '../../types/map';
import { useAuth } from '../../contexts/AuthContext';

interface MultiCampusMapProps {
  events?: EventMarker[];
  filters?: MapFilters;
  onEventClick?: (event: EventMarker) => void;
  onUniversityChange?: (university: University) => void;
  height?: string;
  showCrossCampusEvents?: boolean;
  enableOfflineMode?: boolean;
}

const MultiCampusMap: React.FC<MultiCampusMapProps> = ({
  events = [],
  filters,
  onEventClick,
  onUniversityChange,
  height = '400px',
  showCrossCampusEvents = false,
  enableOfflineMode = true
}) => {
  const mapRef = useRef<any>(null);
  const mapService = MapService.getInstance();
  const { user } = useAuth();

  const [viewState, setViewState] = useState<MapViewState>(() => {
    // Initialize based on user's university or default to UT Austin
    let universityId = 'ut-austin';
    if (user?.email) {
      const userUniversity = mapService.getUniversityByDomain(user.email.split('@')[1]);
      if (userUniversity) {
        universityId = userUniversity.id;
        mapService.setCurrentUniversity(universityId);
      }
    }
    return mapService.getInitialViewState(universityId);
  });

  const [currentUniversity, setCurrentUniversity] = useState<University | null>(() => {
    return mapService.getCurrentUniversity();
  });

  const [mapStyle, setMapStyle] = useState<string>(() => {
    return mapService.getMapStyle();
  });

  const [filteredEvents, setFilteredEvents] = useState<EventMarker[]>([]);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [cacheStatus, setCacheStatus] = useState<any[]>([]);

  // Initialize map based on user's university
  useEffect(() => {
    if (user?.email && !currentUniversity) {
      const domain = user.email.split('@')[1];
      const university = mapService.getUniversityByDomain(domain);
      if (university) {
        mapService.setCurrentUniversity(university.id);
        setCurrentUniversity(university);
        setMapStyle(mapService.getMapStyle(university.id));
        const newViewState = mapService.getInitialViewState(university.id);
        setViewState(newViewState);
        onUniversityChange?.(university);
      }
    }
  }, [user, currentUniversity, onUniversityChange, mapService]);

  // Filter events based on current filters and cross-campus settings
  useEffect(() => {
    let eventsToShow = events;

    if (filters) {
      eventsToShow = mapService.filterEventsByUniversity(events, filters);
    }

    if (!showCrossCampusEvents && currentUniversity) {
      eventsToShow = eventsToShow.filter(event =>
        event.universityId === currentUniversity.id
      );
    }

    setFilteredEvents(eventsToShow);
  }, [events, filters, showCrossCampusEvents, currentUniversity, mapService]);

  const loadCacheStatus = useCallback(async () => {
    try {
      const status = await mapService.getCacheStatus();
      setCacheStatus(status);
    } catch (error) {
      console.error('Failed to load cache status:', error);
    }
  }, [mapService]);

  // Load cache status for offline mode
  useEffect(() => {
    if (enableOfflineMode) {
      loadCacheStatus();
    }
  }, [enableOfflineMode, loadCacheStatus]);

  const handleViewStateChange = useCallback((evt: any) => {
    setViewState(evt.viewState);

    // Check if we should switch universities based on map position
    const universitiesInView = mapService.getUniversitiesInView(evt.viewState);
    if (universitiesInView.length === 1 && universitiesInView[0] !== currentUniversity) {
      const newUniversity = universitiesInView[0];
      mapService.setCurrentUniversity(newUniversity.id);
      setCurrentUniversity(newUniversity);
      setMapStyle(mapService.getMapStyle(newUniversity.id));
      onUniversityChange?.(newUniversity);
    }
  }, [currentUniversity, onUniversityChange]);

  const handleEventMarkerClick = useCallback((event: EventMarker) => {
    onEventClick?.(event);
  }, [onEventClick]);

  const switchToUniversity = useCallback(async (universityId: string) => {
    const university = mapService.getAllUniversities().find(u => u.id === universityId);
    if (university) {
      mapService.setCurrentUniversity(universityId);
      setCurrentUniversity(university);
      setMapStyle(mapService.getMapStyle(universityId));

      const newViewState = mapService.getInitialViewState(universityId);
      setViewState(newViewState);

      onUniversityChange?.(university);

      // Cache university map if offline mode is enabled
      if (enableOfflineMode) {
        try {
          await mapService.cacheUniversityMap(universityId);
          await loadCacheStatus();
        } catch (error) {
          console.error('Failed to cache university map:', error);
        }
      }
    }
  }, [enableOfflineMode, onUniversityChange]);

  const toggleOfflineMode = useCallback(async () => {
    if (!isOfflineMode && currentUniversity) {
      try {
        await mapService.cacheUniversityMap(currentUniversity.id);
        setIsOfflineMode(true);
        await loadCacheStatus();
      } catch (error) {
        console.error('Failed to enable offline mode:', error);
      }
    } else {
      setIsOfflineMode(false);
    }
  }, [isOfflineMode, currentUniversity]);

  const renderEventMarkers = () => {
    // For now, we'll render markers as overlays until we fix the Marker import
    // This is a placeholder implementation
    return null;
  };

  const renderUniversitySelector = () => {
    const universities = mapService.getAllUniversities();

    return (
      <div className="absolute top-4 left-4 bg-white rounded-lg shadow-lg p-2 z-10">
        <select
          value={currentUniversity?.id || ''}
          onChange={(e) => switchToUniversity(e.target.value)}
          className="text-sm border-none outline-none bg-transparent"
        >
          {universities.map((university) => (
            <option key={university.id} value={university.id}>
              {university.shortName}
            </option>
          ))}
        </select>
      </div>
    );
  };

  const renderOfflineControls = () => {
    if (!enableOfflineMode) return null;

    const currentCache = cacheStatus.find(cache => cache.universityId === currentUniversity?.id);

    return (
      <div className="absolute top-4 right-4 bg-white rounded-lg shadow-lg p-2 z-10">
        <button
          onClick={toggleOfflineMode}
          className={`text-xs px-2 py-1 rounded ${
            isOfflineMode ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-700'
          }`}
        >
          {isOfflineMode ? 'Online' : 'Offline'}
        </button>
        {currentCache && (
          <div className="text-xs text-gray-600 mt-1">
            Cached: {(currentCache.size / 1024 / 1024).toFixed(1)}MB
          </div>
        )}
      </div>
    );
  };

  // Validate Mapbox token
  if (!mapService.validateMapboxToken()) {
    return (
      <div
        className="flex items-center justify-center bg-gray-100 border-2 border-dashed border-gray-300"
        style={{ height }}
      >
        <div className="text-center text-gray-600">
          <p className="text-lg font-medium">Map Configuration Required</p>
          <p className="text-sm">Please add REACT_APP_MAPBOX_TOKEN to your environment variables</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative" style={{ height }}>
      <Map
        ref={mapRef}
        {...viewState}
        onMove={handleViewStateChange}
        mapStyle={mapStyle}
        reuseMaps
        mapboxAccessToken={process.env.REACT_APP_MAPBOX_TOKEN}
        style={{ width: '100%', height: '100%' }}
        maxZoom={currentUniversity?.mapConfig.maxZoom || 20}
        minZoom={currentUniversity?.mapConfig.minZoom || 10}
      >
        {renderEventMarkers()}
      </Map>

      {renderUniversitySelector()}
      {renderOfflineControls()}

      {/* University Theme Indicator */}
      {currentUniversity && (
        <div
          className="absolute bottom-4 left-4 w-4 h-4 rounded-full border-2 border-white shadow-lg"
          style={{ backgroundColor: currentUniversity.theme.primary }}
          title={currentUniversity.name}
        />
      )}
    </div>
  );
};

export default MultiCampusMap;