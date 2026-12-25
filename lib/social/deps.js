import { facebookConfigured } from '../live/facebook';
import { youtubeConfigured, makeYouTube } from '../live/youtube';
import { r2FromEnv } from '../r2';
import { makeGraph } from './post';

/** The outside services for posting, from the hosting settings already used for lives and videos. */
export function socialDeps(deps) {
  return {
    ...deps,
    facebook: facebookConfigured() ? makeGraph() : null,
    youtube: youtubeConfigured() ? makeYouTube() : null,
    ytToken: async () => { const d = await deps.db.collection('live_config').doc('youtube').get(); return d.exists ? d.data().refreshToken || '' : ''; },
    r2: r2FromEnv(),
  };
}
