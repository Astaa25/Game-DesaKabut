import { cronJobs, makeFunctionReference } from 'convex/server';

const crons = cronJobs();

const cleanupExpiredRoomsRef = makeFunctionReference<'mutation', Record<string, never>, number>(
  'rooms:cleanupExpiredRooms'
);

// Automatically remove inactive rooms older than 6 hours (PRD 6.2 & 11)
crons.interval(
  'cleanup expired rooms',
  { hours: 1 },
  cleanupExpiredRoomsRef,
  {}
);

export default crons;

