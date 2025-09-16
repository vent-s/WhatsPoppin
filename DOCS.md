# WhatsPoppin - Technical Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Feature Implementation Guide](#feature-implementation-guide)
4. [API Specifications](#api-specifications)
5. [Database Schema](#database-schema)
6. [Mobile App Structure](#mobile-app-structure)
7. [Web App Structure](#web-app-structure)
8. [Development Guidelines](#development-guidelines)
9. [Testing Strategy](#testing-strategy)
10. [Deployment](#deployment)

## Project Overview

### Mission
Create a comprehensive platform for college students to discover, share, and engage with diverse campus and local events beyond traditional party scenes.

### Core Principles
- **Mobile-first approach**: Primary experience optimized for mobile devices
- **Community-driven**: User-generated content and peer recommendations
- **Inclusive discovery**: Events spanning academics, arts, sports, volunteering, and social activities
- **Real-time engagement**: Live updates and instant notifications

## Architecture

### System Overview
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Mobile App    │    │    Web App      │    │   Admin Panel   │
│  (React Native)│    │   (React.js)    │    │   (React.js)    │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────┴─────────────┐
                    │     API Gateway           │
                    │   (Express.js/FastAPI)    │
                    └─────────────┬─────────────┘
                                 │
          ┌──────────────────────┼──────────────────────┐
          │                      │                      │
    ┌─────┴─────┐    ┌─────────────┴─────────────┐    ┌─┴──┐
    │PostgreSQL │    │       Redis Cache         │    │ S3 │
    │ Database  │    │   (Sessions, Rankings)    │    │    │
    └───────────┘    └───────────────────────────┘    └────┘
```

### Technology Stack Details

#### Mobile Application (Primary)
- **Framework**: React Native 0.72+
- **State Management**: Redux Toolkit with RTK Query
- **Navigation**: React Navigation 6
- **UI Components**: React Native Elements or NativeBase
- **Maps**: react-native-maps with Google Maps
- **Push Notifications**: @react-native-firebase/messaging
- **Authentication**: react-native-auth0

#### Web Application (Secondary)
- **Framework**: Next.js 13+ with App Router
- **State Management**: Zustand or Redux Toolkit
- **Styling**: Tailwind CSS
- **UI Components**: Headless UI or Radix UI
- **Maps**: @googlemaps/react-wrapper
- **Authentication**: NextAuth.js

#### Backend Services
- **API Framework**: Node.js with Express.js
- **Database ORM**: Prisma or TypeORM
- **Authentication**: JWT with refresh tokens
- **Real-time**: Socket.io
- **File Upload**: Multer with AWS S3
- **Email Service**: SendGrid or AWS SES
- **Background Jobs**: Bull Queue with Redis

## Feature Implementation Guide

### Phase 1: Forums for Students

#### Core Components
1. **Forum Categories**
   - General Discussion
   - Event Planning
   - Study Groups
   - Campus Life
   - Local Adventures

2. **Post Management**
   - Rich text editor with image/video support
   - Tagging system for events and topics
   - Voting system (upvote/downvote)
   - Comment threading

3. **User Interactions**
   - Follow users and topics
   - Direct messaging
   - Notification system

#### Implementation Steps
```typescript
// Forum Post Model
interface ForumPost {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: ForumCategory;
  tags: string[];
  votes: number;
  createdAt: Date;
  updatedAt: Date;
  comments: Comment[];
}

// API Endpoints
POST /api/forums/posts
GET /api/forums/posts?category=general&page=1
GET /api/forums/posts/:id
PUT /api/forums/posts/:id
DELETE /api/forums/posts/:id
```

### Phase 2: Hotspots on Maps

#### Map Features
1. **Interactive Campus Map**
   - Building locations and names
   - Event markers with real-time updates
   - Popular venue highlighting
   - User check-ins

2. **Event Location Integration**
   - Geocoding for event addresses
   - Distance calculation from user location
   - Route planning integration
   - Venue information overlay

#### Implementation
```typescript
// Location Model
interface EventLocation {
  id: string;
  name: string;
  address: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  venue_type: 'indoor' | 'outdoor' | 'virtual';
  capacity?: number;
  amenities: string[];
}

// Map Component (React Native)
import MapView, { Marker } from 'react-native-maps';

const EventMap = () => {
  return (
    <MapView>
      {events.map(event => (
        <Marker
          key={event.id}
          coordinate={event.location.coordinates}
          title={event.title}
        />
      ))}
    </MapView>
  );
};
```

### Phase 3: Popularity System (Page Ranking)

#### Ranking Algorithm
1. **Engagement Metrics**
   - Views, likes, comments, shares
   - Time spent on event page
   - Check-ins and attendance
   - User ratings and reviews

2. **Popularity Score Calculation**
```typescript
interface PopularityMetrics {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  attendance: number;
  ratings: number;
  avgRating: number;
  recency: number; // Time decay factor
}

const calculatePopularityScore = (metrics: PopularityMetrics): number => {
  const weights = {
    views: 1,
    likes: 3,
    comments: 5,
    shares: 7,
    attendance: 10,
    ratings: 4
  };

  const baseScore =
    metrics.views * weights.views +
    metrics.likes * weights.likes +
    metrics.comments * weights.comments +
    metrics.shares * weights.shares +
    metrics.attendance * weights.attendance +
    (metrics.ratings * metrics.avgRating * weights.ratings);

  // Apply time decay (events lose popularity over time)
  const timeDecay = Math.exp(-metrics.recency / 86400000); // 24 hours

  return baseScore * timeDecay;
};
```

### Phase 4: Interest-Based Algorithm

#### User Profiling
1. **Implicit Signals**
   - Events viewed and attended
   - Forum posts and comments
   - Time spent in different categories
   - Friend connections and shared interests

2. **Explicit Preferences**
   - Onboarding questionnaire
   - Interest tags selection
   - Event category preferences
   - Notification settings

#### Recommendation Engine
```typescript
interface UserProfile {
  id: string;
  interests: string[];
  behavior: {
    eventCategories: Record<string, number>;
    timePreferences: string[];
    locationRadius: number;
  };
  socialGraph: string[]; // Friend user IDs
}

const generateRecommendations = async (userId: string): Promise<Event[]> => {
  const userProfile = await getUserProfile(userId);
  const events = await getAllEvents();

  return events
    .map(event => ({
      ...event,
      score: calculateMatchScore(event, userProfile)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
};
```

### Phase 5: Niche Subforums

#### Subforum Categories
1. **Academic**: Study groups, research, academic events
2. **Sports**: Intramural, club sports, fitness events
3. **Arts**: Theater, music, visual arts, creative workshops
4. **Volunteering**: Community service, charity events
5. **Professional**: Career fairs, networking, internships
6. **Social**: Meetups, cultural events, social gatherings

#### Dynamic Subforum Creation
```typescript
interface Subforum {
  id: string;
  name: string;
  description: string;
  category: string;
  moderators: string[];
  members: string[];
  rules: string[];
  createdAt: Date;
  isOfficial: boolean; // University sanctioned
}

// Allow users to create and moderate their own subforums
const createSubforum = async (data: CreateSubforumData) => {
  const subforum = await prisma.subforum.create({
    data: {
      ...data,
      moderators: [data.creatorId],
      members: [data.creatorId]
    }
  });

  return subforum;
};
```

## API Specifications

### Authentication Endpoints
```
POST /auth/register
POST /auth/login
POST /auth/logout
POST /auth/refresh
POST /auth/forgot-password
POST /auth/reset-password
```

### User Management
```
GET /api/users/profile
PUT /api/users/profile
GET /api/users/:id
POST /api/users/follow/:id
DELETE /api/users/follow/:id
GET /api/users/interests
PUT /api/users/interests
```

### Events
```
GET /api/events?category=&location=&date=
POST /api/events
GET /api/events/:id
PUT /api/events/:id
DELETE /api/events/:id
POST /api/events/:id/attend
DELETE /api/events/:id/attend
POST /api/events/:id/rate
```

### Forums
```
GET /api/forums
GET /api/forums/:forumId/posts
POST /api/forums/:forumId/posts
GET /api/forums/posts/:postId
PUT /api/forums/posts/:postId
DELETE /api/forums/posts/:postId
POST /api/forums/posts/:postId/comments
```

## Database Schema

### Core Tables
```sql
-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  university_id UUID REFERENCES universities(id),
  avatar_url VARCHAR(500),
  bio TEXT,
  interests TEXT[],
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Events
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(200) NOT NULL,
  description TEXT,
  creator_id UUID REFERENCES users(id),
  location_id UUID REFERENCES locations(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  category VARCHAR(50),
  tags TEXT[],
  max_attendees INTEGER,
  is_public BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Forum Posts
CREATE TABLE forum_posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  subforum_id UUID REFERENCES subforums(id),
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  votes INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  is_pinned BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Event Attendance
CREATE TABLE event_attendance (
  event_id UUID REFERENCES events(id),
  user_id UUID REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'attending', -- attending, interested, not_going
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (event_id, user_id)
);
```

## Mobile App Structure

```
src/
├── components/           # Reusable UI components
│   ├── common/          # Generic components
│   ├── forms/           # Form components
│   └── maps/            # Map-related components
├── screens/             # Screen components
│   ├── auth/           # Authentication screens
│   ├── events/         # Event-related screens
│   ├── forums/         # Forum screens
│   └── profile/        # User profile screens
├── navigation/          # Navigation configuration
├── services/           # API calls and business logic
├── store/              # Redux store configuration
├── hooks/              # Custom React hooks
├── utils/              # Utility functions
└── types/              # TypeScript type definitions
```

## Development Guidelines

### Code Standards
- Use TypeScript for type safety
- Follow ESLint and Prettier configurations
- Implement proper error handling
- Write unit and integration tests
- Use semantic commit messages

### Performance Considerations
- Implement lazy loading for screens and components
- Use FlatList for large data sets
- Optimize images and media
- Implement proper caching strategies
- Monitor bundle size and performance metrics

### Security Best Practices
- Validate all user inputs
- Implement rate limiting
- Use HTTPS everywhere
- Store sensitive data securely
- Regular security audits

## Testing Strategy

### Unit Testing
- Jest for JavaScript/TypeScript testing
- React Native Testing Library
- Test coverage minimum 80%

### Integration Testing
- API endpoint testing with Supertest
- Database integration tests
- Third-party service mocking

### E2E Testing
- Detox for React Native
- Cypress for web application
- Critical user journey testing

## Deployment

### Mobile App Distribution
- iOS: App Store Connect
- Android: Google Play Console
- Beta testing via TestFlight and Google Play Internal Testing

### Web Application
- Frontend: Vercel or Netlify
- CDN: CloudFlare
- Monitoring: Vercel Analytics

### Backend Services
- API: Railway, Heroku, or AWS ECS
- Database: AWS RDS PostgreSQL
- Cache: Redis Cloud
- File Storage: AWS S3

### CI/CD Pipeline
```yaml
# .github/workflows/deploy.yml
name: Deploy
on:
  push:
    branches: [main]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Run tests
        run: npm test

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to production
        run: |
          # Deploy mobile app
          # Deploy web app
          # Deploy backend
```

---

*This documentation serves as the technical foundation for WhatsPoppin development. Update regularly as features are implemented and architecture evolves.*