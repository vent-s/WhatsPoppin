# WhatsPoppin - Multi-Campus Event Discovery Platform

## Overview
WhatsPoppin is a scalable mobile and web-based platform designed for college students to discover popular events and adventures beyond just parties. Built with multi-campus expansion at its core, the platform creates university-specific communities while maintaining a unified experience across all campuses.

## Vision: Multi-Campus Expansion
WhatsPoppin is architected from day one to scale across hundreds of universities nationwide. Each campus gets its own dedicated community space while benefiting from shared infrastructure, features, and cross-campus discovery opportunities.

### Campus-First Architecture
- **University-isolated communities**: Each campus has dedicated subforums, events, and user spaces
- **Campus-specific maps**: Tailored mapping experiences for each university's unique geography
- **Flexible content moderation**: University-specific rules and moderators
- **Cross-campus connections**: Optional discovery of events at nearby universities

## Target Audience
- College students across the United States
- **Launch Strategy**: Rolling expansion starting with major state universities
- **Initial pilot**: University of Texas system (UT Austin, UT Dallas, UT San Antonio)
- Focus: Students seeking diverse events and activities, not limited to parties

## MVP Features (Implement One at a Time)

### Phase 1: Core Foundation
1. **Forums for Students** 📱
   - Discussion boards for event planning and discovery
   - Community-driven content creation
   - Real-time messaging and notifications
- M1: Multi-university schema + migrations + seed university-specific subforums; auth + university domain gating.
  - M2: Posts/comments CRUD with university isolation, votes, follows, pagination.
  - M3: File uploads (S3 signed URLs) + attachments in posts/comments with university-scoped storage.
  - M4: Real-time (Socket.io rooms for posts/comments) + in-app notifications with university channels.
  - M5: Push notifications (FCM), device registration, background jobs with campus-specific routing.
  - M6: Moderation v1 (university-specific roles, pin/lock/delete, rate limiting per campus).
  - M7: RN screens + RTK Query hooks + socket integration; polish and test with university switching.
### Phase 2: Discovery & Engagement
2. **Multi-Campus Hotspots & Maps** 🗺️
   - University-specific interactive campus and city maps
   - Cross-campus event discovery with distance-based recommendations
   - Campus-tailored venue highlighting and safety overlays
   - Scalable location infrastructure supporting hundreds of universities
 - M1: Map provider integration (Mapbox/Google) with multi-campus basemap tiles, university-specific theming, and offline caching strategy.
 - M2: Scalable location data model + migrations for multi-university venue metadata, automated geocoding pipeline, and admin tooling for campus coordinate verification.
 - M3: University-scoped event marker rendering with clustering, campus-specific heatmap gradients, and configurable marker states (live, upcoming, sold out).
 - M4: Real-time updates via university-isolated Socket.io channels for location activity, campus-specific timestamps, and graceful polling fallbacks.
 - M5: University-aware filter + search UI (categories, time window, distance radius, cross-campus toggle) with deep links from forum posts.
 - M6: Mobile experience polish (React Native map gestures, location permissions, campus switching, "open in Apple/Google Maps" handoff).
 - M7: Multi-campus web map view using shared component library, university-specific routes, and SEO-friendly event discovery.
 - M8: Campus-scoped analytics + moderation hooks (flag suspicious hotspots, per-university metrics, API quota monitoring).

3. **Multi-Campus Popularity System** 📈
   - University-specific and cross-campus event popularity scoring
   - Campus-tailored trending dashboards with regional insights
   - Scalable voting and rating system with university context

### Phase 3: Personalization & Scale
4. **Cross-Campus Interest Algorithm** 🎯
   - University-specific personalized recommendations with cross-campus discovery
   - Scalable preference learning system across multiple campuses
   - Smart matching for transfer students and campus visitors

5. **University-Scoped Niche Communities** 🏷️
   - Campus-specific specialized communities (study groups, sports, arts, volunteering, etc.)
   - University-aware category filtering with cross-campus interest matching
   - Interest-specific discussion spaces that can connect related groups across campuses
   

## Tech Stack

### Mobile (Primary)
- **Framework**: React Native or Flutter
- **State Management**: Redux/MobX or Provider
- **Navigation**: React Navigation
- **Maps**: Google Maps API or Mapbox

### Web (Secondary)
- **Frontend**: React.js or Next.js
- **State Management**: Redux Toolkit or Zustand
- **Styling**: Tailwind CSS or Styled Components

### Backend
- **API**: Node.js with Express or Python with FastAPI
- **Database**: PostgreSQL with Redis for caching
- **Authentication**: JWT with OAuth integration
- **Real-time**: Socket.io or WebSockets
- **File Storage**: AWS S3 or Cloudinary

### Infrastructure
- **Deployment**: Vercel/Netlify (Frontend), Railway/Heroku (Backend)
- **Monitoring**: Sentry for error tracking
- **Analytics**: Google Analytics or Mixpanel

## Getting Started

### Prerequisites
- Node.js (v18+)
- npm or yarn
- Mobile development environment (Xcode for iOS, Android Studio for Android)

### Installation
```bash
# Clone the repository
git clone https://github.com/yourusername/whatspoppin.git
cd whatspoppin

# Install dependencies
npm install

# Start development server
npm run dev
```

## Development Approach
- **Mobile-first design**: Primary focus on mobile experience
- **Progressive web app**: Web version for desktop accessibility
- **Modular development**: Implement one feature at a time
- **User feedback driven**: Iterate based on student feedback at UT

## Multi-Campus Expansion Roadmap

### Phase 1: Foundation (Q1-Q2)
1. ✅ Multi-university database architecture
2. 🏗️ University-isolated forum system
3. 📋 Campus-specific authentication & domain gating
4. 📋 University switching and cross-campus discovery

### Phase 2: Campus Rollout (Q2-Q3)
5. 📋 University of Texas system pilot (Austin, Dallas, San Antonio)
6. 📋 Multi-campus hotspot mapping
7. 📋 University-specific popularity ranking
8. 📋 Cross-campus event recommendations

### Phase 3: Scale & Expansion (Q3-Q4)
9. 📋 Additional state university systems (California, Florida, New York)
10. 📋 Campus onboarding automation tools
11. 📋 University admin portal for content moderation
12. 📋 Analytics dashboard for campus expansion metrics

### Phase 4: National Scale (Q4+)
13. 📋 Private university partnerships
14. 📋 Community college integration
15. 📋 Inter-university event collaboration features
16. 📋 Alumni network integration for cross-generational connections

## Contributing
1. Fork the repository
2. Create a feature branch
3. Implement one feature at a time
4. Submit pull request with detailed description

## License
MIT License - see LICENSE file for details

---
*Built with ❤️ for college students who want more than just party notifications*
