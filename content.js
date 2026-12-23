const IG_APP_ID = '936619743392459';
const IG_ASBD_ID = '359341';
const TRAY_QUERY_NAME = 'ProfileStoryHighlightsTrayContentQuery_connection';
const TRAY_QUERY_DOC_ID = '38168009559465141';
const REELS_QUERY_NAME = 'PolarisStoriesV3HighlightsPagePaginationQuery';
const REELS_QUERY_DOC_ID = '30275155698751855';

// Compute jazoest as '2' + sum of UTF-16 char codes of fb_dtsg
function computeJazoest(fbDtsg) {
  if (!fbDtsg) return '';
  let sum = 0;
  for (let i = 0; i < fbDtsg.length; i++) {
    sum += fbDtsg.charCodeAt(i);
  }
  return `2${sum}`;
}

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function extractToken(html, patterns) {
  for (const regex of patterns) {
    const match = html.match(regex);
    if (match && match[1]) return match[1].replace(/\\\//g, '/');
  }
  return '';
}

// Extract dynamic security tokens from Instagram's session/page
function getIgTokens() {
  const csrftoken = getCookie('csrftoken');
  const userId = getCookie('ds_user_id');
  const html = document.documentElement.innerHTML;

  const fb_dtsg =
    document.querySelector('input[name="fb_dtsg"]')?.value ||
    extractToken(html, [
      /"DTSGInitialData",\[\],\{"token":"([^"]+)"/,
      /"DTSGInitData",\[\],\{"token":"([^"]+)"/,
      /"dtsg":\{"token":"([^"]+)"/,
      /"fb_dtsg":"([^"]+)"/
    ]);

  const lsd =
    document.querySelector('input[name="lsd"]')?.value ||
    extractToken(html, [
      /"LSD",\[\],\{"token":"([^"]+)"/,
      /"lsd":"([^"]+)"/
    ]);

  return {
    csrftoken,
    userId,
    fb_dtsg,
    lsd,
    jazoest: computeJazoest(fb_dtsg)
  };
}

// Helper for Instagram Web internal GraphQL requests
async function igGraphQL(friendlyName, docId, variables) {
  const tokens = getIgTokens();
  if (!tokens.fb_dtsg) {
    throw new Error('Token fb_dtsg not found. Refresh the Instagram page (F5) and try again.');
  }

  const params = new URLSearchParams({
    __a: '1',
    __d: 'www',
    __user: '0',
    __comet_req: '7',
    fb_dtsg: tokens.fb_dtsg,
    jazoest: tokens.jazoest,
    fb_api_caller_class: 'RelayModern',
    fb_api_req_friendly_name: friendlyName,
    server_timestamps: 'true',
    variables: JSON.stringify(variables),
    doc_id: docId
  });
  if (tokens.lsd) params.set('lsd', tokens.lsd);

  const headers = {
    'Accept': '*/*',
    'Content-Type': 'application/x-www-form-urlencoded',
    'X-ASBD-ID': IG_ASBD_ID,
    'X-CSRFToken': tokens.csrftoken,
    'X-FB-Friendly-Name': friendlyName,
    'X-IG-App-ID': IG_APP_ID,
    'X-Requested-With': 'XMLHttpRequest'
  };
  if (tokens.lsd) headers['X-FB-LSD'] = tokens.lsd;

  const res = await fetch('https://www.instagram.com/api/graphql', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: params.toString()
  });

  if (!res.ok) throw new Error(`HTTP ${res.status} (${friendlyName})`);
  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(json.errors[0].message || `GraphQL error (${friendlyName})`);
  }
  return json;
}

// Helper per chiamate REST interne (/api/v1/highlights/...)
async function igRestPost(endpoint, bodyObj) {
  const tokens = getIgTokens();
  const res = await fetch(`https://www.instagram.com${endpoint}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Accept': '*/*',
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-ASBD-ID': IG_ASBD_ID,
      'X-CSRFToken': tokens.csrftoken,
      'X-IG-App-ID': IG_APP_ID,
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: new URLSearchParams(bodyObj).toString()
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.status === 'fail') {
    throw new Error(json.message || 'Request rejected by Instagram');
  }
  return json;
}

// Pausa casuale tra 1.5s e 2.8s per simulare comportamento umano
const humanDelay = (minMs = 1500, jitterMs = 1300) =>
  new Promise(r => setTimeout(r, minMs + Math.random() * jitterMs));

// Ascolta i comandi provenienti dal Side Panel
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'FETCH_HIGHLIGHTS') {
    loadUserHighlights()
      .then(data => sendResponse({ success: true, data }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // Mantiene aperto il canale asincrono
  }

  if (msg.action === 'APPLY_CHANGES') {
    applyQueue(msg.operations)
      .then(result => sendResponse({ success: true, ...result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});

// Scarica l'elenco completo delle raccolte sul profilo
async function fetchHighlightsTray(userId) {
  const nodes = [];
  let after = null;

  for (let page = 0; page < 20; page++) {
    const json = await igGraphQL(TRAY_QUERY_NAME, TRAY_QUERY_DOC_ID, {
      after,
      before: null,
      first: '50',
      last: null,
      max_highlights_to_fetch_on_pagination: null,
      user_id: userId
    });

    const conn = json?.data?.highlights;
    const edges = conn?.edges || [];
    for (const edge of edges) {
      if (edge?.node) nodes.push(edge.node);
    }

    const pageInfo = conn?.page_info;
    if (!pageInfo?.has_next_page || !pageInfo?.end_cursor || pageInfo.end_cursor === after) {
      break;
    }
    after = pageInfo.end_cursor;
    await humanDelay(300, 300);
  }

  return nodes;
}

// Scarica le storie contenute nelle raccolte tramite paginazione GraphQL
async function fetchHighlightReels(reelIds) {
  const reelsById = new Map();
  let after = null;

  for (let page = 0; page < 50; page++) {
    const json = await igGraphQL(REELS_QUERY_NAME, REELS_QUERY_DOC_ID, {
      after,
      before: null,
      first: 5,
      initial_reel_id: reelIds[0],
      is_highlight: true,
      last: null,
      reel_ids: reelIds,
      __relay_internal__pv__PolarisCommunityNoteStoriesLabelEnabledrelayprovider: true
    });

    const conn = json?.data?.xdt_api__v1__feed__reels_media__connection;
    const edges = conn?.edges || [];
    for (const edge of edges) {
      if (edge?.node?.id) {
        reelsById.set(edge.node.id, edge.node);
      }
    }

    const pageInfo = conn?.page_info;
    if (!pageInfo?.has_next_page || !pageInfo?.end_cursor || pageInfo.end_cursor === after) {
      break;
    }
    after = pageInfo.end_cursor;
    await humanDelay(350, 350);
  }

  // Fallback per eventuali raccolte mancanti (es. prima raccolta se saltata dalla paginazione)
  const missingIds = reelIds.filter(id => !reelsById.has(id));
  if (missingIds.length > 0) {
    try {
      const reelsData = await igRestPost('/api/v1/feed/reels_media/', {
        reel_ids: JSON.stringify(missingIds)
      });
      for (const id of missingIds) {
        if (reelsData?.reels?.[id]) {
          reelsById.set(id, reelsData.reels[id]);
        }
      }
    } catch (_) {
      // Se reels_media REST non è disponibile, lascia vuoti solo gli eventuali mancanti
    }
  }

  return reelsById;
}

// Retrieve current user ID, highlights tray, and story items
async function loadUserHighlights() {
  const { userId } = getIgTokens();
  if (!userId) throw new Error('Please log in to Instagram first.');

  const tray = await fetchHighlightsTray(userId);
  const reelIds = tray.map(h => h.id).filter(Boolean);
  if (reelIds.length === 0) return [];

  const reelsById = await fetchHighlightReels(reelIds);

  return tray.map(h => {
    const fullReel = reelsById.get(h.id) || {};
    return {
      id: h.id, // es. "highlight:1798..."
      title: h.title ?? '',
      cover: h.cover_media?.cropped_image_version?.url || '',
      items: (fullReel.items || []).map(item => {
        const candidates = item.image_versions2?.candidates || [];
        const thumb = candidates[1]?.url || candidates[0]?.url || '';
        const preview = candidates.reduce((best, candidate) => {
          const area = (candidate.width || 0) * (candidate.height || 0);
          const bestArea = best ? (best.width || 0) * (best.height || 0) : -1;
          return area > bestArea ? candidate : best;
        }, null);

        return {
          id: item.id || item.pk, // Formato "mediaPk_userId" usato da edit_reel
          thumb,
          preview: preview?.url || thumb,
          takenAt: item.taken_at,
          isVideo: item.media_type === 2
        };
      })
    };
  });
}

// Execute the update queue sequentially
async function applyQueue(operations) {
  const tokens = getIgTokens();
  if (!tokens.fb_dtsg) {
    throw new Error('Token fb_dtsg not found. Refresh the Instagram page (F5) and try again.');
  }

  const createdMap = {};

  for (let i = 0; i < operations.length; i++) {
    const op = operations[i];

    if (op.type === 'create') {
      const mediaIds = op.added || [];
      if (mediaIds.length === 0) continue;

      const coverMediaId = String(mediaIds[0]).split('_')[0];
      const res = await igRestPost('/api/v1/highlights/create_reel/', {
        cover: JSON.stringify({ media_id: coverMediaId }),
        media_ids: JSON.stringify(mediaIds),
        source: 'self_profile',
        title: op.title || '',
        jazoest: tokens.jazoest,
        fb_dtsg: tokens.fb_dtsg
      });

      const realId = res?.reel?.id || res?.highlight_id || res?.id || '';
      if (realId) {
        createdMap[op.highlightId] = realId;
      }
    } else {
      const targetId = createdMap[op.highlightId] || op.highlightId;
      const endpoint = `/api/v1/highlights/${encodeURIComponent(targetId)}/edit_reel/`;
      const edit = (added, removed) => igRestPost(endpoint, {
        added_media_ids: JSON.stringify(added),
        removed_media_ids: JSON.stringify(removed),
        source: 'story_viewer_profile',
        title: op.title || '',
        jazoest: tokens.jazoest,
        fb_dtsg: tokens.fb_dtsg
      });

      if (op.type === 'reorder') {
        const storyId = op.added?.[0];
        // Instagram ignores an add when the story is already in the highlight.
        // Remove and add it back so the highlight receives a fresh update timestamp.
        await edit([], [storyId]);
        await humanDelay(500, 500);
        await edit([storyId], []);
      } else {
        await edit(op.added || [], op.removed || []);
      }
    }

    if (i < operations.length - 1) {
      await humanDelay();
    }
  }

  return { createdMap };
}
