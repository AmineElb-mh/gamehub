// Local PeerJS signalling server, for development and the end-to-end tests.
// Run `npm run peer`, then start the app with VITE_PEER_HOST=localhost (see .env.example).
import { PeerServer } from 'peer';

const port = Number(process.env.PEER_PORT || 9000);
PeerServer({ port, host: process.env.PEER_HOST || '0.0.0.0', path: '/gamehub', allow_discovery: false });
console.log(`PeerJS server on http://localhost:${port}/gamehub`);
