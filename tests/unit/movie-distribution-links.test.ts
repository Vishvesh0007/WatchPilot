import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/audit", () => ({
  logAuditAction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) =>
    React.createElement("img", { src: String(props.src || ""), alt: String(props.alt || "") }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

import { NextRequest } from "next/server";
import { POST as createMediaPost, GET as listAdminMediaGet } from "@/app/api/v1/admin/media/route";
import {
  PATCH as updateMediaPatch,
  GET as getAdminMediaById,
} from "@/app/api/v1/admin/media/[id]/route";
import { GET as getPublicMediaById } from "@/app/api/v1/media/[id]/route";
import { logAuditAction } from "@/lib/audit";
import { adminMediaStore, invalidateMediaCache } from "@/modules/media/admin-store";
import { getMediaDetail, MediaDetail } from "@/modules/media/service";
import { TitleHero } from "@/components/title/TitleHero";

const SAMPLE_DOWNLOAD_URL =
  "https://download.blender.org/peach/bigbuckbunny_movies/BigBuckBunny_320x180.mp4";
const SAMPLE_DOWNLOAD_URL_2 =
  "https://archive.org/download/BigBuckBunny_124/BigBuckBunny_512kb.mp4";
const SAMPLE_TORRENT_URL =
  "https://archive.org/download/BigBuckBunny_124/BigBuckBunny_124_archive.torrent";
const SAMPLE_MAGNET_URI =
  "magnet:?xt=urn:btih:c12fe1c06bba254a9dc9f519b335aa7c1367a88a&dn=Big+Buck+Bunny";

function buildJsonRequest(
  url: string,
  method: "GET" | "POST" | "PATCH",
  body?: unknown,
  role?: string
): NextRequest {
  const headers = new Headers();
  if (role) {
    headers.set("x-user-id", `staff-${role.toLowerCase()}`);
    headers.set("x-user-role", role);
  } else {
    headers.set("x-unauthenticated", "true");
  }
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  return new NextRequest(url, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function makeMediaDetail(overrides: Partial<MediaDetail> = {}): MediaDetail {
  return {
    id: "movie-sample-1",
    type: "MOVIE",
    title: "Big Buck Bunny",
    originalTitle: "Big Buck Bunny",
    synopsis: "An open-license animated short film.",
    releaseDate: new Date("2008-05-30"),
    runtimeMinutes: 10,
    originCountry: "NL",
    rating: 8.2,
    ratingCount: 5000,
    popularity: 85,
    posterUrl: "https://archive.org/download/BigBuckBunny_124/poster.jpg",
    backdropUrl: null,
    trailerUrl: null,
    watchNowLink: null,
    downloadLink: null,
    torrentLink: null,
    genres: ["Animation", "Comedy"],
    moods: ["Feel-Good"],
    languages: ["en"],
    availability: [],
    credits: [],
    seasons: [],
    ratingsSummary: { average: 8.2, count: 5000, distribution: { 5: 3000, 4: 1500, 3: 500 } },
    similar: [],
    groupedAvailability: {
      subscription: [],
      freeAds: [],
      rent: [],
      buy: [],
      outdated: [],
    },
    attribution: { text: "Test", url: "https://example.org" },
    ...overrides,
  };
}

const createdIds: string[] = [];

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(async () => {
  while (createdIds.length > 0) {
    const id = createdIds.pop();
    if (id) {
      adminMediaStore.delete(id);
      await invalidateMediaCache(id);
    }
  }
});

describe("Movie Download Link & Torrent Link Feature", () => {
  it("1. creates a movie with both downloadLink and torrentLink", async () => {
    const req = buildJsonRequest(
      "http://localhost:3000/api/v1/admin/media",
      "POST",
      {
        type: "MOVIE",
        title: "Big Buck Bunny",
        downloadLink: SAMPLE_DOWNLOAD_URL,
        torrentLink: SAMPLE_TORRENT_URL,
      },
      "ADMIN"
    );

    const res = await createMediaPost(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.media.type).toBe("MOVIE");
    expect(json.media.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(json.media.torrentLink).toBe(SAMPLE_TORRENT_URL);
    createdIds.push(json.media.id);

    // Confirm admin GET returns them
    const adminListRes = await listAdminMediaGet(
      buildJsonRequest("http://localhost:3000/api/v1/admin/media?q=Big+Buck+Bunny", "GET", undefined, "ADMIN")
    );
    expect(adminListRes.status).toBe(200);
    const listJson = await adminListRes.json();
    const found = listJson.items.find((i: { id: string }) => i.id === json.media.id);
    expect(found?.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(found?.torrentLink).toBe(SAMPLE_TORRENT_URL);
  });

  it("2. creates a movie with only downloadLink", async () => {
    const req = buildJsonRequest(
      "http://localhost:3000/api/v1/admin/media",
      "POST",
      {
        type: "MOVIE",
        title: "Open Film Download Only",
        downloadLink: "https://hubcloud.mov/drive/m3w3vcr1yrzmxsr",
      },
      "EDITOR"
    );

    const res = await createMediaPost(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    createdIds.push(json.media.id);

    expect(json.media.downloadLink).toBe("https://hubcloud.mov/drive/m3w3vcr1yrzmxsr");
    expect(json.media.torrentLink).toBeNull();
  });

  it("3. creates a movie with only torrentLink (supporting both .torrent URLs and magnet links)", async () => {
    const req = buildJsonRequest(
      "http://localhost:3000/api/v1/admin/media",
      "POST",
      {
        type: "MOVIE",
        title: "Open Film Magnet Only",
        torrentLink: SAMPLE_MAGNET_URI,
      },
      "ADMIN"
    );

    const res = await createMediaPost(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    createdIds.push(json.media.id);

    expect(json.media.downloadLink).toBeNull();
    expect(json.media.torrentLink).toBe(SAMPLE_MAGNET_URI);
  });

  it("4. updates either link independently without clobbering the other", async () => {
    const createRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Independent Update Movie",
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_TORRENT_URL,
        },
        "ADMIN"
      )
    );
    const created = (await createRes.json()).media;
    createdIds.push(created.id);

    // Update only downloadLink
    const patchDownload = await updateMediaPatch(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "PATCH",
        { downloadLink: SAMPLE_DOWNLOAD_URL_2 },
        "EDITOR"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchDownload.status).toBe(200);
    const afterDownload = (await patchDownload.json()).media;
    expect(afterDownload.downloadLink).toBe(SAMPLE_DOWNLOAD_URL_2);
    expect(afterDownload.torrentLink).toBe(SAMPLE_TORRENT_URL);

    // Update only torrentLink to magnet link
    const patchTorrent = await updateMediaPatch(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "PATCH",
        { torrentLink: SAMPLE_MAGNET_URI },
        "ADMIN"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchTorrent.status).toBe(200);
    const afterTorrent = (await patchTorrent.json()).media;
    expect(afterTorrent.downloadLink).toBe(SAMPLE_DOWNLOAD_URL_2);
    expect(afterTorrent.torrentLink).toBe(SAMPLE_MAGNET_URI);
  });

  it("5. removes either link independently when cleared with null or empty string", async () => {
    const createRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Clear Links Movie",
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_MAGNET_URI,
        },
        "ADMIN"
      )
    );
    const created = (await createRes.json()).media;
    createdIds.push(created.id);

    // Remove downloadLink only (using null)
    const clearDownload = await updateMediaPatch(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "PATCH",
        { downloadLink: null },
        "ADMIN"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(clearDownload.status).toBe(200);
    const afterClearDownload = (await clearDownload.json()).media;
    expect(afterClearDownload.downloadLink).toBeNull();
    expect(afterClearDownload.torrentLink).toBe(SAMPLE_MAGNET_URI);

    // Remove torrentLink only (using empty string)
    const clearTorrent = await updateMediaPatch(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "PATCH",
        { torrentLink: "" },
        "ADMIN"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(clearTorrent.status).toBe(200);
    const afterClearTorrent = (await clearTorrent.json()).media;
    expect(afterClearTorrent.downloadLink).toBeNull();
    expect(afterClearTorrent.torrentLink).toBeNull();
  });

  it("6. rejects invalid URLs, insecure schemes, shorteners, non-.torrent HTTPS URLs, and blocked domains", async () => {
    const badPayloads = [
      { downloadLink: "http://insecure.example/movie.mp4" },
      { downloadLink: "javascript:alert(1)" },
      { downloadLink: "not-a-valid-url" },
      { downloadLink: "https://192.168.1.50/movie.mp4" },
      { downloadLink: "https://bit.ly/short-download" },
      { downloadLink: "https://thepiratebay.org/download/movie.mp4" },
      { downloadLink: "https://cdn.gdflix.cfd/file/abc" },
      { downloadLink: "https://drive.google.com/uc?id=12345" },
      { torrentLink: "http://archive.org/file.torrent" },
      { torrentLink: "https://archive.org/movies/not-a-torrent-file" },
      { torrentLink: "https://yts.mx/torrent/download/abc.torrent" },
    ];

    for (const payload of badPayloads) {
      const res = await createMediaPost(
        buildJsonRequest(
          "http://localhost:3000/api/v1/admin/media",
          "POST",
          {
            type: "MOVIE",
            title: "Invalid Link Movie",
            ...payload,
          },
          "ADMIN"
        )
      );
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe("VALIDATION_FAILED");
    }
  });

  it("7. rejects malformed magnet links and magnet trackers targeting blocked domains", async () => {
    const badMagnets = [
      "magnet:missing-question-mark",
      "magnet:?",
      "magnet:?dn=NoExactTopic",
      "magnet:?xt=urn:btih:tooshort",
      "magnet:?xt=urn:sha1:123456",
      `magnet:?xt=urn:btih:c12fe1c06bba254a9dc9f519b335aa7c1367a88a&tr=${encodeURIComponent("https://thepiratebay.org/announce")}`,
    ];

    for (const torrentLink of badMagnets) {
      const res = await createMediaPost(
        buildJsonRequest(
          "http://localhost:3000/api/v1/admin/media",
          "POST",
          {
            type: "MOVIE",
            title: "Bad Magnet Movie",
            torrentLink,
          },
          "ADMIN"
        )
      );
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe("VALIDATION_FAILED");
    }
  });

  it("8. rejects unauthenticated, USER, and MODERATOR requests with 401/403", async () => {
    const unauthRes = await createMediaPost(
      buildJsonRequest("http://localhost:3000/api/v1/admin/media", "POST", {
        type: "MOVIE",
        title: "Unauthorized Create",
        downloadLink: SAMPLE_DOWNLOAD_URL,
      })
    );
    expect(unauthRes.status).toBe(401);

    const userRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Regular User Create",
          downloadLink: SAMPLE_DOWNLOAD_URL,
        },
        "USER"
      )
    );
    expect(userRes.status).toBe(403);

    const modPatchRes = await updateMediaPatch(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media/fixture-4",
        "PATCH",
        { downloadLink: SAMPLE_DOWNLOAD_URL },
        "MODERATOR"
      ),
      { params: Promise.resolve({ id: "fixture-4" }) }
    );
    expect(modPatchRes.status).toBe(403);
  });

  it("9. records audit logs on movie creation and link updates/removals", async () => {
    const createRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Audit Logged Movie",
          downloadLink: SAMPLE_DOWNLOAD_URL,
        },
        "ADMIN"
      )
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).media;
    createdIds.push(created.id);

    expect(logAuditAction).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "staff-admin",
        action: "MEDIA_CREATE",
        targetType: "Media",
        targetId: created.id,
        meta: expect.objectContaining({
          after: {
            watchNowLink: null,
            downloadLink: SAMPLE_DOWNLOAD_URL,
            torrentLink: null,
          },
        }),
      })
    );

    const patchRes = await updateMediaPatch(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "PATCH",
        {
          downloadLink: null,
          torrentLink: SAMPLE_MAGNET_URI,
        },
        "EDITOR"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchRes.status).toBe(200);

    expect(logAuditAction).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "staff-editor",
        action: "MEDIA_UPDATE",
        targetType: "Media",
        targetId: created.id,
        meta: expect.objectContaining({
          before: expect.objectContaining({
            downloadLink: SAMPLE_DOWNLOAD_URL,
            torrentLink: null,
          }),
          after: expect.objectContaining({
            downloadLink: null,
            torrentLink: SAMPLE_MAGNET_URI,
          }),
        }),
      })
    );
  });

  it("10. prevents non-movie records (anime, series) from receiving downloadLink or torrentLink", async () => {
    for (const nonMovieType of ["ANIME_MOVIE", "TV_SERIES", "ANIME_SERIES", "TV_SHOW", "SPECIAL"]) {
      const createRes = await createMediaPost(
        buildJsonRequest(
          "http://localhost:3000/api/v1/admin/media",
          "POST",
          {
            type: nonMovieType,
            title: `Non-Movie ${nonMovieType}`,
            downloadLink: SAMPLE_DOWNLOAD_URL,
          },
          "ADMIN"
        )
      );
      expect(createRes.status).toBe(400);
      const errJson = await createRes.json();
      expect(errJson.error.code).toBe("INVALID_MEDIA_TYPE");
    }

    // Also test PATCH against an existing non-movie fixture (fixture-0 is ANIME_MOVIE, fixture-2 is ANIME_SERIES)
    const patchAnimeRes = await updateMediaPatch(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media/fixture-0",
        "PATCH",
        { torrentLink: SAMPLE_MAGNET_URI },
        "ADMIN"
      ),
      { params: Promise.resolve({ id: "fixture-0" }) }
    );
    expect(patchAnimeRes.status).toBe(400);
    const patchJson = await patchAnimeRes.json();
    expect(patchJson.error.code).toBe("INVALID_MEDIA_TYPE");
  });

  it("11. returns links for public movie details and renders Download & Torrent buttons in TitleHero", async () => {
    const createRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Public Detail Movie",
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_TORRENT_URL,
        },
        "ADMIN"
      )
    );
    const created = (await createRes.json()).media;
    createdIds.push(created.id);

    // Public service & public API route return the links
    const detail = await getMediaDetail(created.id, "IN");
    expect(detail?.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(detail?.torrentLink).toBe(SAMPLE_TORRENT_URL);

    const apiRes = await getPublicMediaById(
      new NextRequest(`http://localhost:3000/api/v1/media/${created.id}`),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(apiRes.status).toBe(200);
    const apiJson = await apiRes.json();
    expect(apiJson.media.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(apiJson.media.torrentLink).toBe(SAMPLE_TORRENT_URL);

    // Admin GET by ID also returns the fields
    const adminGetRes = await getAdminMediaById(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "GET",
        undefined,
        "ADMIN"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(adminGetRes.status).toBe(200);
    const adminGetJson = await adminGetRes.json();
    expect(adminGetJson.media.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(adminGetJson.media.torrentLink).toBe(SAMPLE_TORRENT_URL);

    // TitleHero renders Download and Torrent external links cleanly for HTTPS .torrent
    const htmlWithTorrentUrl = renderToStaticMarkup(
      React.createElement(TitleHero, {
        media: makeMediaDetail({
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_TORRENT_URL,
        }),
      })
    );
    expect(htmlWithTorrentUrl).toContain(`href="${SAMPLE_DOWNLOAD_URL}"`);
    expect(htmlWithTorrentUrl).toContain(">Download<");
    expect(htmlWithTorrentUrl).toContain(`href="${SAMPLE_TORRENT_URL}"`);
    expect(htmlWithTorrentUrl).toContain(">Torrent<");
    expect(htmlWithTorrentUrl).toContain('target="_blank"');
    expect(htmlWithTorrentUrl).toContain('rel="noopener noreferrer"');

    // TitleHero handles magnet links without forcing target="_blank"
    const htmlWithMagnet = renderToStaticMarkup(
      React.createElement(TitleHero, {
        media: makeMediaDetail({
          downloadLink: null,
          torrentLink: SAMPLE_MAGNET_URI,
        }),
      })
    );
    expect(htmlWithMagnet).not.toContain(">Download<");
    expect(htmlWithMagnet).toContain(">Torrent<");
    expect(htmlWithMagnet).toContain(SAMPLE_MAGNET_URI.replace(/&/g, "&amp;"));
  });

  it("12. hides Download and Torrent buttons independently when links are empty or media is not MOVIE", () => {
    const htmlNoLinks = renderToStaticMarkup(
      React.createElement(TitleHero, {
        media: makeMediaDetail({
          downloadLink: null,
          torrentLink: null,
        }),
      })
    );
    expect(htmlNoLinks).not.toContain(">Download<");
    expect(htmlNoLinks).not.toContain(">Torrent<");

    const htmlDownloadOnly = renderToStaticMarkup(
      React.createElement(TitleHero, {
        media: makeMediaDetail({
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: null,
        }),
      })
    );
    expect(htmlDownloadOnly).toContain(">Download<");
    expect(htmlDownloadOnly).not.toContain(">Torrent<");

    const htmlNonMovie = renderToStaticMarkup(
      React.createElement(TitleHero, {
        media: makeMediaDetail({
          type: "ANIME_MOVIE",
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_MAGNET_URI,
        }),
      })
    );
    expect(htmlNonMovie).not.toContain(">Download<");
    expect(htmlNonMovie).not.toContain(">Torrent<");
  });
});

describe("Movie Unrestricted Watch Now Link Feature", () => {
  it("1 & 2. accepts any valid HTTP or HTTPS external URL including domains not in ProviderDomain without rewriting", async () => {
    const externalHttpUrl = "http://custom-hosting.example.org/watch?movie=f1&part=1#player";
    const externalHttpsUrl = "https://unregistered-video-host.io/embed/alpha?token=AbC123_XyZ";

    const res1 = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Unrestricted HTTP Watch Movie",
          watchNowLink: externalHttpUrl,
        },
        "ADMIN"
      )
    );
    expect(res1.status).toBe(201);
    const json1 = await res1.json();
    createdIds.push(json1.media.id);
    expect(json1.media.watchNowLink).toBe(externalHttpUrl);

    const res2 = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Unrestricted HTTPS Watch Movie",
          watchNowLink: externalHttpsUrl,
        },
        "EDITOR"
      )
    );
    expect(res2.status).toBe(201);
    const json2 = await res2.json();
    createdIds.push(json2.media.id);
    expect(json2.media.watchNowLink).toBe(externalHttpsUrl);
  });

  it("3 & 4. edits and clears Watch Now URL independently while preserving Download and Torrent links", async () => {
    const initialWatch = "https://stream-alpha.example/movies/watch?id=1";
    const updatedWatch = "https://stream-beta.example/v2/play/1?hd=true";

    const createRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Edit Clear Watch Now Movie",
          watchNowLink: initialWatch,
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_TORRENT_URL,
        },
        "ADMIN"
      )
    );
    const created = (await createRes.json()).media;
    createdIds.push(created.id);

    // Edit watchNowLink
    const editRes = await updateMediaPatch(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "PATCH",
        { watchNowLink: updatedWatch },
        "ADMIN"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(editRes.status).toBe(200);
    const edited = (await editRes.json()).media;
    expect(edited.watchNowLink).toBe(updatedWatch);
    expect(edited.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(edited.torrentLink).toBe(SAMPLE_TORRENT_URL);

    // Clear watchNowLink using empty string
    const clearRes = await updateMediaPatch(
      buildJsonRequest(
        `http://localhost:3000/api/v1/admin/media/${created.id}`,
        "PATCH",
        { watchNowLink: "" },
        "EDITOR"
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(clearRes.status).toBe(200);
    const cleared = (await clearRes.json()).media;
    expect(cleared.watchNowLink).toBeNull();
    expect(cleared.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(cleared.torrentLink).toBe(SAMPLE_TORRENT_URL);
  });

  it("5. saves a movie without a Watch Now URL and rejects malformed or non-HTTP(S) schemes", async () => {
    const noWatchRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "No Watch Now Movie",
        },
        "ADMIN"
      )
    );
    expect(noWatchRes.status).toBe(201);
    const noWatchJson = await noWatchRes.json();
    createdIds.push(noWatchJson.media.id);
    expect(noWatchJson.media.watchNowLink).toBeNull();

    for (const invalidWatchUrl of [
      "not-a-url",
      "javascript:alert(1)",
      "ftp://files.example.com/movie.mp4",
      "data:text/html,<script>alert(1)</script>",
    ]) {
      const badRes = await createMediaPost(
        buildJsonRequest(
          "http://localhost:3000/api/v1/admin/media",
          "POST",
          {
            type: "MOVIE",
            title: "Bad Watch Now URL",
            watchNowLink: invalidWatchUrl,
          },
          "ADMIN"
        )
      );
      expect(badRes.status).toBe(400);
      const badJson = await badRes.json();
      expect(badJson.error.code).toBe("VALIDATION_FAILED");
    }

    // Non-movie records cannot receive watchNowLink
    const nonMovieRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "TV_SERIES",
          title: "Series With Watch Now Rejected",
          watchNowLink: "https://example.org/watch",
        },
        "ADMIN"
      )
    );
    expect(nonMovieRes.status).toBe(400);
    expect((await nonMovieRes.json()).error.code).toBe("INVALID_MEDIA_TYPE");
  });

  it("6, 7, 8, 9 & 10. returns watchNowLink in movie details API, renders Watch Now -> Download -> Torrent in order, and hides Watch Now when empty", async () => {
    const watchUrl = "https://any-host.example/watch/film?quality=1080p&lang=en";
    const createRes = await createMediaPost(
      buildJsonRequest(
        "http://localhost:3000/api/v1/admin/media",
        "POST",
        {
          type: "MOVIE",
          title: "Full Action Buttons Movie",
          watchNowLink: watchUrl,
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_TORRENT_URL,
        },
        "ADMIN"
      )
    );
    const created = (await createRes.json()).media;
    createdIds.push(created.id);

    const detail = await getMediaDetail(created.id, "IN");
    expect(detail?.watchNowLink).toBe(watchUrl);
    expect(detail?.downloadLink).toBe(SAMPLE_DOWNLOAD_URL);
    expect(detail?.torrentLink).toBe(SAMPLE_TORRENT_URL);

    const apiRes = await getPublicMediaById(
      new NextRequest(`http://localhost:3000/api/v1/media/${created.id}`),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(apiRes.status).toBe(200);
    const apiJson = await apiRes.json();
    expect(apiJson.media.watchNowLink).toBe(watchUrl);

    // Render TitleHero with all three buttons and verify exact URLs, attributes, and button order (Watch Now -> Download -> Torrent)
    const htmlAllThree = renderToStaticMarkup(
      React.createElement(TitleHero, {
        media: makeMediaDetail({
          watchNowLink: watchUrl,
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_TORRENT_URL,
        }),
      })
    );
    expect(htmlAllThree).toContain(`href="${watchUrl.replace(/&/g, "&amp;")}"`);
    expect(htmlAllThree).toContain(">Watch Now<");
    expect(htmlAllThree).toContain(">Download<");
    expect(htmlAllThree).toContain(">Torrent<");
    expect(htmlAllThree).toContain('target="_blank"');
    expect(htmlAllThree).toContain('rel="noopener noreferrer"');

    const watchIdx = htmlAllThree.indexOf(">Watch Now<");
    const downloadIdx = htmlAllThree.indexOf(">Download<");
    const torrentIdx = htmlAllThree.indexOf(">Torrent<");
    expect(watchIdx).toBeGreaterThan(-1);
    expect(downloadIdx).toBeGreaterThan(watchIdx);
    expect(torrentIdx).toBeGreaterThan(downloadIdx);

    // Hidden when watchNowLink is empty while Download & Torrent still render
    const htmlWithoutWatch = renderToStaticMarkup(
      React.createElement(TitleHero, {
        media: makeMediaDetail({
          watchNowLink: null,
          downloadLink: SAMPLE_DOWNLOAD_URL,
          torrentLink: SAMPLE_TORRENT_URL,
        }),
      })
    );
    expect(htmlWithoutWatch).not.toContain(">Watch Now<");
    expect(htmlWithoutWatch).toContain(">Download<");
    expect(htmlWithoutWatch).toContain(">Torrent<");
  });
});
