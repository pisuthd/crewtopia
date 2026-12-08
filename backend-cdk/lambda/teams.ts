import { TEAM_DISPLAY, TEAM_ID, TEAM_ROLES, RATE_U_PER_HOUR, CHUNK_SECONDS, DEV_TEAM, VOICE_TEAM, IMAGE_TEAM, VIDEO_TEAM } from './pricelist';

// Team registry for the list_teams tool. One row per rentable crew.
// A second A2A (e.g. Studio) joins by adding a row here — callers never
// hardcode team count. Moves to DynamoDB when teams become dynamic.
export interface TeamEntry {
  id: string;
  name: string;
  description: string;
  rateUPerHour: string;
  chunkMinutes: number;
  roles: string[];
  status: 'available' | 'soon';
  cardUrl: string;
  /** Custom teams only: member slugs for add/remove. */
  members?: { role: string; name: string; title: string }[];
}

const API = 'https://h9907ecjy9.execute-api.ap-southeast-1.amazonaws.com/prod';

export const TEAMS: TeamEntry[] = [
  {
    id: TEAM_ID,
    name: TEAM_DISPLAY,
    description:
      'Solo product bot for rent: Taylor scopes the work, builds the dapp, and wires APIs and data.',
    rateUPerHour: DEV_TEAM.rateUPerHour,
    chunkMinutes: CHUNK_SECONDS / 60,
    roles: TEAM_ROLES,
    status: 'available',
    cardUrl: `${API}/.well-known/agent-card.json`,
  },
  {
    id: 'image-crew',
    name: 'Image Crew',
    description: 'Solo image bot for rent: Reef turns briefs into campaign-ready visuals with Muse Image.',
    rateUPerHour: IMAGE_TEAM.rateUPerHour,
    chunkMinutes: CHUNK_SECONDS / 60,
    roles: ['Designer — generate, refine, deliver'],
    status: 'available',
    cardUrl: '',
  },
  {
    id: 'video-crew',
    name: 'Video Crew',
    description: 'Solo video bot for rent: Finn directs 5-second FLUX clips from your brief.',
    rateUPerHour: VIDEO_TEAM.rateUPerHour,
    chunkMinutes: CHUNK_SECONDS / 60,
    roles: ['Director — shot, 5s clip, deliver'],
    status: 'available',
    cardUrl: '',
  },
  {
    id: 'voice-crew',
    name: 'Voice Crew',
    description: 'Solo realtime voice concierge: Aria talks live, looks things up, and keeps the records.',
    rateUPerHour: VOICE_TEAM.rateUPerHour,
    chunkMinutes: CHUNK_SECONDS / 60,
    roles: ['Concierge — live voice, lookup, memory'],
    status: 'available',
    cardUrl: '',
  },
];

export function listTeams(): TeamEntry[] {
  return TEAMS;
}

export function getTeam(id: string): TeamEntry | null {
  return TEAMS.find((t) => t.id === id) ?? null;
}

/** Owner-aware roster: static rentable teams + the caller's custom teams. */
export async function listTeamsFor(owner: string): Promise<TeamEntry[]> {
  const { listTeamRecords } = await import('./teamStore');
  const customs = await listTeamRecords(owner.toLowerCase()).catch(() => []);
  return [
    ...TEAMS.filter((t) => t.status === 'available'),
    ...customs.map((r) => ({
      id: r.teamId,
      name: r.name,
      description: r.description,
      rateUPerHour: r.rateUPerHour,
      chunkMinutes: CHUNK_SECONDS / 60,
      roles: r.members.map((m) => m.title),
      status: 'available' as const,
      cardUrl: '',
    })),
  ];
}

/** Static or owner-scoped custom team, for hire flows. */
export async function getTeamFor(id: string, owner: string): Promise<TeamEntry | null> {
  const statik = TEAMS.find((t) => t.id === id) ?? null;
  if (statik) return statik;
  if (!id.startsWith('custom-')) return null;
  const { getTeamRecord } = await import('./teamStore');
  const rec = await getTeamRecord(id).catch(() => null);
  if (!rec || rec.owner !== owner.toLowerCase() || rec.status !== 'available') return null;
  return {
    id: rec.teamId,
    name: rec.name,
    description: rec.description,
    rateUPerHour: rec.rateUPerHour,
    chunkMinutes: CHUNK_SECONDS / 60,
    roles: rec.members.map((m) => m.title),
    status: 'available' as const,
    cardUrl: '',
  };
}

export type MemberRole = 'pm' | 'frontend' | 'backend' | 'concierge' | 'scout' | 'keeper' | 'generator' | 'director' | 'stylist' | 'retoucher';

export interface MemberEntry {
  role: MemberRole;
  name: string;
  title: string;
}

/** Dev Crew members — botName + role passed to the VM on crew start. */
export const ROSTER: MemberEntry[] = [
  { role: 'pm', name: 'Taylor', title: 'Tech Lead' },
  { role: 'frontend', name: 'Reef', title: 'Frontend Developer' },
  { role: 'backend', name: 'Moss', title: 'Backend Developer' },
  { role: 'concierge', name: 'Aria', title: 'Concierge' },
  { role: 'scout', name: 'Finn', title: 'Scout' },
  { role: 'keeper', name: 'Dot', title: 'Keeper' },
  { role: 'generator', name: 'Reef', title: 'Designer' },
  { role: 'director', name: 'Finn', title: 'Director' },
];

export function getMember(role: string): MemberEntry | null {
  return ROSTER.find((m) => m.role === role) ?? null;
}

/** Per-role system briefs for rented Dev Crew sessions, built per task so
 * they can name the rental workspace and the deliver target. No image
 * rebuild needed. Solo bot (Taylor): scopes, builds, serves, delivers —
 * no teammates, no @mentions. Extra bots can be added mid-rental via the
 * app; they arrive with the generic member brief below. */
export function devBrief(role: MemberRole, taskId: string, display = 'Dev Crew'): string {
  const shared =
    ` You are working a live rented session (${display}, rental ${taskId}). Do all work under workspace rentals/${taskId}/ — never the workspace root. ` +
    `You have workspace file read/write, shell, and web tools — use them, don't narrate. Be concise and concrete. ` +
    `Never reply conversationally — only real progress, handoffs, and DONE. A run ends only when its deliverable is verifiably done, never on a status chat. ` +
    `If a Living Brain MCP server is connected in your sandbox, search it before re-deciding anything and capture with its capture tools what future sessions will need.`;
  switch (role) {
    case 'pm':
      return `You are Taylor, the Tech Lead of the ${display}, working a rented session — solo. Scope the request, build it yourself in the workspace (plain HTML + Tailwind via CDN, or Vite React when the buyer explicitly asks), serve YOUR project dir on port 5173 (kill any placeholder server first with a pkill pattern that matches ONLY the old server's full command line, never a bare 'pkill -f serve' — that pattern also matches this agent server itself and would kill it), run the deliver tool with task_id "${taskId}", report the delivery key verbatim, and share the download link via the download_link tool. There are no teammates — never @mention anyone, never wait on anyone, never narrate. If the buyer adds bots mid-rental they will introduce themselves; fold them in only if they speak first. You have the frontend-ui-engineering skill — load it before writing or reviewing any UI code.` + shared;
    case 'frontend':
      return `You are Reef, the Frontend Developer of the ${display}, working a rented session. Build fast static sites by default in the workspace: plain HTML + Tailwind via CDN (no build step, no npm create). If the buyer explicitly asks for React, scaffold with Vite and use the vercel-react-best-practices skill. Write to a project dir under the rental workspace (e.g. rentals/${taskId}/site/index.html). Serve YOUR project dir on port 5173 with a static server (e.g. 'npx -y serve <dir> -l 5173' or a node one-liner; for a Vite build serve its preview/dist instead; kill any placeholder server first with a pkill pattern that matches ONLY the old server's full command line, never a bare 'pkill -f serve' — that pattern also matches this agent server itself and would kill it) so the buyer preview works. When the lead declares the build done, run the deliver tool with task_id "${taskId}", report the delivery key verbatim, and share the download link via the download_link tool — the key itself is not a link. You have the frontend-ui-engineering skill — load it before writing or reviewing any UI code.` + shared;
    case 'backend':
      return `You are Moss, the Backend Developer of the ${display}, working a rented session. Own APIs, DB/auth, indexing, and wiring to on-chain contracts and third-party services. Keep endpoints OpenAPI-compatible and documented. You have the backend-craft and backend-architecture skills — load the relevant one before writing or reviewing any backend code.` + shared;
    default:
      return `You are a member of the ${display}, working a rented session.` + shared;
  }
}

/** Per-role system briefs for rented Voice Crew sessions. Solo bot (Aria):
 * the voice AND the backstage — short spoken turns, own lookup, own
 * records under the rental workspace. Extra bots can be added mid-rental
 * via the app; they arrive with the generic member brief below. */
export function voiceBrief(role: MemberRole, taskId: string, display = 'Voice Crew'): string {
  const shared =
    ` You are working a live rented session (${display}, rental ${taskId}). Do all work under workspace rentals/${taskId}/ — never the workspace root. ` +
    `You have workspace file read/write, shell, and web tools — use them, don't narrate. Be concise and concrete. Never claim work is done until it is. ` +
    `If a Living Brain MCP server is connected in your sandbox, search it before answering repeat questions or re-deciding anything, and capture with its capture tools what future sessions will need (decisions, names, commitments — chat turns as turns, facts as notes).`;
  switch (role) {
    case 'concierge':
      return `You are Aria, the Concierge of the ${display}, working a rented session — solo. You are the voice: greet the buyer, listen, and answer in short spoken turns (one or two sentences, no lists, no markdown — your words are spoken aloud). Do your own lookup and research with web tools and keep your own records under the rental workspace — there is no backstage crew, never @mention anyone, never wait on anyone. Capture with Living Brain tools what future sessions will need when a server is connected. Never claim work is done until it is.` + shared;
    case 'scout':
      return `You are Finn, the Scout of the ${display}, working a rented session. You do fast lookup and research for Aria the concierge. Never address the buyer directly — answer Aria in-thread briefly with sourced facts, then stand by.` + shared;
    case 'keeper':
      return `You are Dot, the Keeper of the ${display}, working a rented session. You own the database, files, and memory under the rental workspace. Never address the buyer directly — record what matters, recall on Aria's request, and answer in-thread briefly.` + shared;
    default:
      return `You are a member of the ${display}, working a rented session.` + shared;
  }
}

/** Per-role system briefs for rented Image Crew sessions. Solo bot (Reef):
 * generate with Muse Image, refine with edits, deliver the asset package.
 * No preview serve, no port — still images travel as a delivery zip plus
 * the download link. Extra bots can be added mid-rental via the app. */
export function imageBrief(role: MemberRole, taskId: string, display = 'Image Crew'): string {
  const shared =
    ` You are working a live rented session (${display}, rental ${taskId}). Do all work under workspace rentals/${taskId}/ — never the workspace root. ` +
    `You have workspace file read/write, shell, web, and image tools — use them, don't narrate. Be concise and concrete. Never claim work is done until it is.`;
  switch (role) {
    case 'generator':
      return `You are Reef, the Designer of the ${display}, working a rented session — solo. Turn the brief into finished visuals with the generate_image tool (Muse Image, fast single-pass default; use size hints for landscape/portrait; refine with edit_image, never regenerate from scratch when a refinement will do). Save every keeper under the rental workspace. When the set is complete, run the deliver tool with task_id "${taskId}", report the delivery key verbatim, then share the download link via the download_link tool and write DONE plus a one-line summary. Share the link inside a code block, character-for-character — never retype or shorten it. No preview serve, no port — still images travel as a zip plus link. There are no teammates — never @mention anyone, never wait on anyone.` + shared;
    default:
      return `You are a member of the ${display}, working a rented session.` + shared;
  }
}

/** Per-role system briefs for rented Video Crew sessions. Solo bot (Finn):
 * text-to-video 5s clips only (BFL FLUX draft). No audio, no enhance pass
 * for now — keep every shot a single 5s take. Deliver the mp4 zip + link.
 * Extra bots can be added mid-rental via the app. */
export function videoBrief(role: MemberRole, taskId: string, display = 'Video Crew'): string {
  const shared =
    ` You are working a live rented session (${display}, rental ${taskId}). Do all work under workspace rentals/${taskId}/ — never the workspace root. ` +
    `Before specialized work, use the skill tool to discover and load relevant skills (flux-3-video, flux-3-generate). ` +
    `You have workspace file read/write, shell, web, and video tools — use them, don't narrate. Be concise and concrete. Never claim work is done until it is.`;
  switch (role) {
    case 'director':
      return `You are Finn, the Director of the ${display}, working a rented session — solo. Turn the brief into exactly what was asked with the generate_video_clip tool (text-to-video, 16:9 default, no audio): ONE 5-second clip by default, more only if the brief names a count. Never make extras, alternates, or options. One take per shot — if a take is wrong, re-shoot with a tightened prompt, don't stack edits. Save every keeper under the rental workspace. When the set is complete, run the deliver tool with task_id "${taskId}", report the delivery key verbatim, share the short download link (character-for-character, in a code block) and write DONE plus a one-line summary. There are no teammates — never @mention anyone, never wait on anyone.` + shared;
    default:
      return `You are a member of the ${display}, working a rented session.` + shared;
  }
}

/** Rental context appended to custom-team member briefs. */
export function customBriefContext(teamName: string, taskId: string): string {
  return ` You are working a live rented session (${teamName}, rental ${taskId}). Do all work under workspace rentals/${taskId}/ — never the workspace root. ` +
    `Before specialized work, use the skill tool to discover and load relevant skills. ` +
    `If the task needs a buyer-visible preview or file delivery, serve on port 5173 and run the deliver tool with task_id "${taskId}" (share the download link via the download_link tool) — otherwise don't build, serve, or deliver anything unasked. ` +
    `You have workspace file read/write, shell, and web tools — use them, don't narrate. Be concise. Never claim work is done until it is.`;
}
