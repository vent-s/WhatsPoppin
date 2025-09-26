import React, { useState, useEffect } from 'react';
import { MapIcon, AdjustmentsHorizontalIcon, MapPinIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import MultiCampusMap from '../components/map/MultiCampusMap';
import { EventMarker, MapFilters, University } from '../types/map';
import { MapService } from '../services/map/mapService';

const Maps: React.FC = () => {
  const mapService = MapService.getInstance();
  const [selectedUniversity, setSelectedUniversity] = useState<University | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [events, setEvents] = useState<EventMarker[]>([]);
  const [filters, setFilters] = useState<MapFilters>({
    universityIds: [],
    categories: [],
    timeRange: {
      start: new Date(),
      end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Next 7 days
    },
    status: ['live', 'upcoming'],
    crossCampusEnabled: false
  });

  // Load demo events
  useEffect(() => {
    const demoEvents: EventMarker[] = [
      {
        id: '1',
        eventId: 'event-1',
        location: {
          id: 'loc-1',
          name: 'Main Mall',
          type: 'outdoor',
          coordinates: { latitude: 30.2849, longitude: -97.7341 },
          universityId: 'ut-austin',
          isVerified: true,
          amenities: ['wifi', 'restrooms']
        },
        status: 'live',
        attendeeCount: 45,
        popularity: 78,
        startTime: new Date(),
        title: 'Study Group Meetup',
        category: 'academic',
        universityId: 'ut-austin'
      },
      {
        id: '2',
        eventId: 'event-2',
        location: {
          id: 'loc-2',
          name: 'Student Union',
          type: 'building',
          coordinates: { latitude: 30.2821, longitude: -97.7335 },
          universityId: 'ut-austin',
          isVerified: true,
          amenities: ['food', 'wifi', 'restrooms']
        },
        status: 'upcoming',
        attendeeCount: 23,
        popularity: 65,
        startTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
        title: 'Food Truck Festival',
        category: 'food',
        universityId: 'ut-austin'
      },
      {
        id: '3',
        eventId: 'event-3',
        location: {
          id: 'loc-3',
          name: 'Engineering Building',
          type: 'building',
          coordinates: { latitude: 30.2868, longitude: -97.7394 },
          universityId: 'ut-austin',
          isVerified: true,
          amenities: ['wifi', 'labs']
        },
        status: 'upcoming',
        attendeeCount: 12,
        popularity: 42,
        startTime: new Date(Date.now() + 4 * 60 * 60 * 1000),
        title: 'Tech Talk: AI in Engineering',
        category: 'tech',
        universityId: 'ut-austin'
      },
      {
        id: '4',
        eventId: 'event-4',
        location: {
          id: 'loc-4',
          name: 'Central Plaza',
          type: 'outdoor',
          coordinates: { latitude: 32.9857, longitude: -96.7501 },
          universityId: 'ut-dallas',
          isVerified: true,
          amenities: ['wifi', 'parking']
        },
        status: 'live',
        attendeeCount: 67,
        popularity: 89,
        startTime: new Date(Date.now() - 30 * 60 * 1000),
        title: 'Basketball Pickup Games',
        category: 'sports',
        universityId: 'ut-dallas'
      }
    ];

    setEvents(demoEvents);
  }, []);

  const handleUniversityChange = (university: University) => {
    setSelectedUniversity(university);
  };

  const handleEventClick = (event: EventMarker) => {
    alert(`Event: ${event.title}\nLocation: ${event.location.name}\nStatus: ${event.status}\nAttendees: ${event.attendeeCount}`);
  };

  const handleFilterChange = (newFilters: Partial<MapFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const toggleCrossCampus = () => {
    setFilters(prev => ({
      ...prev,
      crossCampusEnabled: !prev.crossCampusEnabled
    }));
  };

  const getActiveEventsCount = () => {
    return events.filter(event =>
      event.status === 'live' &&
      (!selectedUniversity || filters.crossCampusEnabled || event.universityId === selectedUniversity.id)
    ).length;
  };

  const getUpcomingEventsCount = () => {
    return events.filter(event =>
      event.status === 'upcoming' &&
      (!selectedUniversity || filters.crossCampusEnabled || event.universityId === selectedUniversity.id)
    ).length;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-4 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <MapIcon className="h-8 w-8 text-primary-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Campus Maps</h1>
                <p className="text-sm text-gray-600">
                  {selectedUniversity ? selectedUniversity.name : 'Multi-Campus Event Discovery'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              {/* Stats */}
              <div className="hidden md:flex items-center space-x-6 text-sm">
                <div className="flex items-center space-x-1">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span className="text-gray-600">{getActiveEventsCount()} Live</span>
                </div>
                <div className="flex items-center space-x-1">
                  <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                  <span className="text-gray-600">{getUpcomingEventsCount()} Upcoming</span>
                </div>
              </div>

              {/* Cross-campus toggle */}
              <button
                onClick={toggleCrossCampus}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  filters.crossCampusEnabled
                    ? 'bg-primary-100 text-primary-800'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {filters.crossCampusEnabled ? 'Cross-Campus ON' : 'Campus Only'}
              </button>

              {/* Filters button */}
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center space-x-1 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                <AdjustmentsHorizontalIcon className="h-4 w-4" />
                <span>Filters</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-white border-b shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Categories */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Categories</label>
                <div className="space-y-2">
                  {['academic', 'sports', 'food', 'tech', 'social'].map((category) => (
                    <label key={category} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={filters.categories.includes(category)}
                        onChange={(e) => {
                          const categories = e.target.checked
                            ? [...filters.categories, category]
                            : filters.categories.filter(c => c !== category);
                          handleFilterChange({ categories });
                        }}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="ml-2 text-sm text-gray-600 capitalize">{category}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                <div className="space-y-2">
                  {['live', 'upcoming', 'ended'].map((status) => (
                    <label key={status} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={filters.status.includes(status as any)}
                        onChange={(e) => {
                          const statusList = e.target.checked
                            ? [...filters.status, status as any]
                            : filters.status.filter(s => s !== status);
                          handleFilterChange({ status: statusList });
                        }}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="ml-2 text-sm text-gray-600 capitalize">{status}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Time Range */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Time Range</label>
                <select
                  value="7days"
                  onChange={(e) => {
                    const days = parseInt(e.target.value);
                    handleFilterChange({
                      timeRange: {
                        start: new Date(),
                        end: new Date(Date.now() + days * 24 * 60 * 60 * 1000)
                      }
                    });
                  }}
                  className="block w-full text-sm border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                >
                  <option value="1">Today</option>
                  <option value="3">Next 3 days</option>
                  <option value="7">Next 7 days</option>
                  <option value="30">Next 30 days</option>
                </select>
              </div>

              {/* Universities */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Universities</label>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {mapService.getAllUniversities().map((university) => (
                    <label key={university.id} className="flex items-center">
                      <input
                        type="checkbox"
                        checked={filters.universityIds.includes(university.id)}
                        onChange={(e) => {
                          const universityIds = e.target.checked
                            ? [...filters.universityIds, university.id]
                            : filters.universityIds.filter(id => id !== university.id);
                          handleFilterChange({ universityIds });
                        }}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="ml-2 text-sm text-gray-600">{university.shortName}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <MultiCampusMap
            events={events}
            filters={filters}
            onEventClick={handleEventClick}
            onUniversityChange={handleUniversityChange}
            height="70vh"
            showCrossCampusEvents={filters.crossCampusEnabled}
            enableOfflineMode={true}
          />
        </div>

        {/* Legend */}
        <div className="mt-6 bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Map Legend</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Event Status</h4>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-blue-500 rounded-full border-2 border-white"></div>
                  <span className="text-sm text-gray-600">Live Events</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-orange-500 rounded-full border-2 border-white"></div>
                  <span className="text-sm text-gray-600">Upcoming Events</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-gray-400 rounded-full border-2 border-white"></div>
                  <span className="text-sm text-gray-600">Ended Events</span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Marker Size</h4>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 bg-primary-500 rounded-full border-2 border-white"></div>
                  <span className="text-sm text-gray-600">High Popularity</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 bg-primary-500 rounded-full border-2 border-white"></div>
                  <span className="text-sm text-gray-600">Medium Popularity</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-primary-500 rounded-full border-2 border-white"></div>
                  <span className="text-sm text-gray-600">Low Popularity</span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">University Themes</h4>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-orange-600 rounded-full"></div>
                  <span className="text-sm text-gray-600">UT Austin</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                  <span className="text-sm text-gray-600">UT Dallas</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-orange-400 rounded-full"></div>
                  <span className="text-sm text-gray-600">UTSA</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Maps;