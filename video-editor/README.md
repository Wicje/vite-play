# Video Editor

A distributed video processing system that automatically removes silence from videos and generates subtitles using AI transcription.

## Features

- **Video Upload & Recording**: Upload existing videos or record new ones directly in the browser
- **Automatic Silence Removal**: Uses FFmpeg to detect and remove silent segments
- **AI Transcription**: Generates accurate subtitles using OpenAI Whisper
- **Real-time Processing**: Track job progress with live status updates
- **Scalable Architecture**: Microservices-based design with Redis queues
- **Cloud Storage**: MinIO S3-compatible storage for all media files

## Architecture

The system consists of several microservices:

- **API Gateway** (`services/api-gateway`): Handles file uploads and job management
- **Processing Worker** (`services/worker-processing`): Merges video chunks and initiates processing
- **Silence Worker** (`services/worker-silence`): Detects and removes silent segments
- **Transcription Worker** (`services/worker-transcription`): Generates subtitles using AI
- **Finalizer Worker** (`services/worker-finalizer`): Combines processed video with subtitles
- **Web Frontend** (`apps/web`): Next.js application for user interaction

## Prerequisites

- Node.js 18+
- Docker and Docker Compose
- FFmpeg (for video processing)

## Quick Start

1. **Clone and setup**:
   ```bash
   git clone <repository>
   cd video-editor
   ```

2. **Start infrastructure**:
   ```bash
   docker-compose up -d
   ```

3. **Install dependencies and start services**:
   ```bash
   # API Gateway
   cd services/api-gateway
   npm install
   npm run dev

   # Workers (in separate terminals)
   cd services/worker-processing && npm install && npm run dev
   cd services/worker-silence && npm install && npm run dev
   cd services/worker-transcription && npm install && npm run dev
   cd services/worker-finalizer && npm install && npm run dev

   # Frontend
   cd apps/web
   npm install
   npm run dev
   ```

4. **Access the application**:
   - Frontend: http://localhost:3000
   - API Gateway: http://localhost:3001

## Environment Variables

Create `.env` files in each service directory:

### API Gateway & Workers
```env
# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379

# MinIO Configuration
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=video-editor

# OpenAI (for transcription worker)
OPENAI_API_KEY=your_openai_api_key_here
```

## Docker Services

The `docker-compose.yml` includes:

- **Redis**: Message queue and caching
- **MinIO**: S3-compatible object storage
- **MinIO Console**: Web interface for storage management

Access MinIO Console at http://localhost:9001 (admin/password123)

## API Endpoints

### Upload Endpoints
- `POST /api/upload/init` - Initialize file upload
- `POST /api/upload/complete` - Complete upload and start processing

### Status Endpoints
- `GET /api/status/:jobId` - Get job status and progress

## Processing Pipeline

1. **Upload**: Video uploaded to MinIO storage
2. **Processing**: Video chunks merged if needed
3. **Silence Detection**: FFmpeg analyzes audio for silent segments
4. **Transcription**: OpenAI Whisper generates transcript
5. **Finalization**: Silent segments removed, subtitles added
6. **Completion**: Processed video and VTT subtitles available for download

## Development

### Project Structure
```
video-editor/
├── apps/
│   └── web/                 # Next.js frontend
├── services/
│   ├── api-gateway/         # Main API service
│   ├── worker-processing/   # Video processing
│   ├── worker-silence/      # Silence detection
│   ├── worker-transcription/# AI transcription
│   └── worker-finalizer/    # Final assembly
├── libs/
│   ├── types/              # Shared TypeScript types
│   └── utils/              # Shared utilities
└── docker-compose.yml      # Infrastructure setup
```

### Adding New Features

1. **New Job Types**: Add to `libs/types/index.ts`
2. **New Workers**: Create in `services/` directory
3. **API Changes**: Update `services/api-gateway`
4. **UI Updates**: Modify `apps/web/src/components`

## Troubleshooting

### Common Issues

1. **FFmpeg not found**: Install FFmpeg and ensure it's in PATH
2. **Redis connection failed**: Check Docker containers are running
3. **MinIO access denied**: Verify credentials and bucket exists
4. **OpenAI API errors**: Check API key and quota

### Logs

Check service logs for debugging:
```bash
# Docker services
docker-compose logs redis
docker-compose logs minio

# Application services (check terminal outputs)
```

## Production Deployment

For production deployment:

1. Use environment-specific `.env` files
2. Set up proper Redis cluster
3. Configure MinIO with persistent storage
4. Use process managers (PM2) for Node.js services
5. Set up reverse proxy (nginx) for load balancing
6. Configure monitoring and logging

## License

MIT License - see LICENSE file for details