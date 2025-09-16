# WhatsPoppin - College Event Discovery Platform

## Overview
WhatsPoppin is a mobile and web-based platform designed for college students across the U.S. to discover popular events and adventures beyond just parties. Starting with UT, the platform focuses on building a community-driven forum where students can find diverse activities that match their interests.

## Target Audience
- College students across the United States
- Initial launch: University of Texas (UT)
- Focus: Students seeking diverse events and activities, not limited to parties

## MVP Features (Implement One at a Time)

### Phase 1: Core Foundation
1. **Forums for Students** 📱
   - Discussion boards for event planning and discovery
   - Community-driven content creation
   - Real-time messaging and notifications

### Phase 2: Discovery & Engagement
2. **Hotspots on Maps** 🗺️
   - Interactive campus and city maps
   - Event location markers with real-time updates
   - Popular venue highlighting

3. **Popularity System (Page Ranking)** 📈
   - Event popularity scoring based on engagement
   - Trending events dashboard
   - User voting and rating system

### Phase 3: Personalization
4. **Interest-Based Algorithm** 🎯
   - Personalized event recommendations
   - User preference learning system
   - Smart matching for new users

5. **Niche Subforums** 🏷️
   - Specialized communities (study groups, sports, arts, volunteering, etc.)
   - Category-based event filtering
   - Interest-specific discussion spaces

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

## Roadmap
1. ✅ Project setup and core architecture
2. 🏗️ Forum system implementation
3. 📋 Hotspot mapping integration
4. 📋 Popularity ranking system
5. 📋 Interest-based recommendations
6. 📋 Niche subforum creation
7. 📋 Beta testing at UT
8. 📋 Multi-university expansion

## Contributing
1. Fork the repository
2. Create a feature branch
3. Implement one feature at a time
4. Submit pull request with detailed description

## License
MIT License - see LICENSE file for details

---
*Built with ❤️ for college students who want more than just party notifications*