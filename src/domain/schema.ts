import { z } from 'zod';

/** Data contracts for the (fictional) league. The season file is validated with these before anything renders. */

export const ClubSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(40),
  short: z.string().length(3),
});
export type Club = z.infer<typeof ClubSchema>;

export const MatchStatusSchema = z.enum(['FT', 'POSTPONED', 'SCHEDULED']);

export const MatchSchema = z
  .object({
    id: z.string().min(1),
    matchday: z.number().int().min(1),
    kickoff: z.iso.datetime(),
    homeId: z.string(),
    awayId: z.string(),
    status: MatchStatusSchema,
    homeGoals: z.number().int().min(0).nullable(),
    awayGoals: z.number().int().min(0).nullable(),
  })
  .refine((m) => m.homeId !== m.awayId, { message: 'A club cannot play itself' })
  .refine((m) => (m.status === 'FT') === (m.homeGoals !== null && m.awayGoals !== null), {
    message: 'Only full-time matches have a score',
  });
export type Match = z.infer<typeof MatchSchema>;

export const FanReactionSchema = z.object({
  id: z.string(),
  matchday: z.number().int().min(1),
  author: z.string().regex(/^@[\w.]{2,30}$/),
  mood: z.enum(['furious', 'hopeful', 'resigned', 'gallows-humour']),
  text: z.string().min(1).max(280),
  postedAt: z.iso.datetime(),
});
export type FanReaction = z.infer<typeof FanReactionSchema>;

export const SeasonSchema = z
  .object({
    league: z.string(),
    season: z.string(),
    focusClubId: z.string(),
    relegationSpots: z.number().int().min(1),
    clubs: z.array(ClubSchema).min(4),
    matches: z.array(MatchSchema),
    reactions: z.array(FanReactionSchema),
  })
  .superRefine((season, ctx) => {
    const ids = new Set(season.clubs.map((c) => c.id));
    if (!ids.has(season.focusClubId)) ctx.addIssue({ code: 'custom', message: 'focusClubId is not a club' });
    if (season.relegationSpots >= season.clubs.length) ctx.addIssue({ code: 'custom', message: 'Too many relegation spots' });
    for (const match of season.matches) {
      if (!ids.has(match.homeId) || !ids.has(match.awayId)) ctx.addIssue({ code: 'custom', message: `Unknown club in ${match.id}` });
    }
  });
export type Season = z.infer<typeof SeasonSchema>;
