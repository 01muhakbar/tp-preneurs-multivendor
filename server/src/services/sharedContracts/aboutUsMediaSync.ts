const isPlainObject = (value: unknown): value is Record<string, any> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const toText = (value: unknown): string => String(value ?? "").trim();

const normalizeComparableText = (value: unknown): string =>
  toText(value)
    .toLowerCase()
    .replace(/[.,;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const LEGACY_MISSION_TITLES = new Set([
  "collaborative creation space",
  "educational quality first",
  "edupreneurial spirit",
  "learning solutions",
  "ruang kolaborasi cipta karya",
  "mengutamakan kualitas edukasi",
  "membangun jiwa edupreneurship",
  "menghadirkan solusi belajar",
]);

const isPlaceholderTeamTitle = (value: unknown): boolean =>
  /^name\s+\d+$/i.test(toText(value));

const isPlaceholderTeamSubtitle = (value: unknown): boolean =>
  /^role\s+\d+$/i.test(toText(value));

export const isLegacyOrPlaceholderAboutUsMember = (member: any): boolean => {
  const title = normalizeComparableText(member?.title);
  if (!title) return false;
  return LEGACY_MISSION_TITLES.has(title) || isPlaceholderTeamTitle(member?.title);
};

export const extractMemberImage = (member: any): string =>
  toText(member?.imageDataUrl ?? member?.image);

export const extractMemberSubtitle = (member: any): string => {
  const raw = toText(member?.subTitle ?? member?.subtitle);
  return isPlaceholderTeamSubtitle(raw) ? "" : raw;
};

export const hasCustomAboutUsTeamMember = (member: any): boolean => {
  if (!isPlainObject(member)) return false;
  if (isLegacyOrPlaceholderAboutUsMember(member)) return false;
  return Boolean(
    extractMemberImage(member) ||
      toText(member.title) ||
      extractMemberSubtitle(member)
  );
};

export const findMatchingMemberByName = (
  members: any[],
  targetTitle: unknown
): Record<string, any> | null => {
  const normalizedTarget = normalizeComparableText(targetTitle);
  if (!normalizedTarget || !Array.isArray(members)) return null;
  for (const candidate of members) {
    if (!isPlainObject(candidate)) continue;
    const candidateName = normalizeComparableText(candidate.title);
    if (candidateName && candidateName === normalizedTarget) {
      return candidate;
    }
  }
  return null;
};

const padMembersToSix = (members: any[]): Array<{ imageDataUrl: string; title: string; subTitle: string }> =>
  Array.from({ length: 6 }, (_, index) => {
    const member = isPlainObject(members[index]) ? members[index] : {};
    return {
      imageDataUrl: extractMemberImage(member),
      title: isPlaceholderTeamTitle(member.title) ? "" : toText(member.title),
      subTitle: extractMemberSubtitle(member),
    };
  });

export interface SyncAboutUsMediaOptions {
  /**
   * When true (e.g. during an explicit Admin Save/Publish from ID mode),
   * clearing an image in ID also clears the corresponding image in EN.
   * When false (read-time fallback), non-empty images in ID override EN while
   * empty images in ID fall back to EN's existing image.
   */
  mirrorClears?: boolean;
}

/**
 * Synchronizes About Us visual assets (header background, hero visual, vision/mission image)
 * and team member photos/roster from the Indonesian (`id`) customization into a target
 * language customization (`en`), while preserving all localized prose text in the target language.
 */
export const syncAboutUsMediaFromIndonesian = (
  targetPayload: Record<string, any>,
  indonesianPayload: Record<string, any> | null | undefined,
  options: SyncAboutUsMediaOptions = {}
): Record<string, any> => {
  if (!isPlainObject(targetPayload) || !isPlainObject(indonesianPayload)) {
    return targetPayload;
  }

  const targetAbout = isPlainObject(targetPayload.aboutUs) ? targetPayload.aboutUs : null;
  const idAbout = isPlainObject(indonesianPayload.aboutUs) ? indonesianPayload.aboutUs : null;
  if (!targetAbout || !idAbout) {
    return targetPayload;
  }

  const { mirrorClears = false } = options;

  const pickImage = (idVal: unknown, targetVal: unknown): string => {
    const idImg = toText(idVal);
    const targetImg = toText(targetVal);
    if (idImg) return idImg;
    return mirrorClears ? "" : targetImg;
  };

  const nextPageHeaderBg = pickImage(
    idAbout.pageHeader?.backgroundImageDataUrl ??
      idAbout.pageHeader?.backgroundImage ??
      idAbout.pageHeader?.imageDataUrl,
    targetAbout.pageHeader?.backgroundImageDataUrl ??
      targetAbout.pageHeader?.backgroundImage ??
      targetAbout.pageHeader?.imageDataUrl
  );

  const nextTopRightImg = pickImage(
    idAbout.topContentRight?.imageDataUrl ?? idAbout.topContentRight?.image,
    targetAbout.topContentRight?.imageDataUrl ?? targetAbout.topContentRight?.image
  );

  const nextContentImg = pickImage(
    idAbout.contentSection?.contentImageDataUrl ??
      idAbout.contentSection?.imageDataUrl ??
      idAbout.contentSection?.image,
    targetAbout.contentSection?.contentImageDataUrl ??
      targetAbout.contentSection?.imageDataUrl ??
      targetAbout.contentSection?.image
  );

  const idMembersRaw = Array.isArray(idAbout.ourTeam?.members) ? idAbout.ourTeam.members : [];
  const targetMembersRaw = Array.isArray(targetAbout.ourTeam?.members)
    ? targetAbout.ourTeam.members
    : [];

  const idHasUploadedTeamPhotos = idMembersRaw.some(
    (member: any) => hasCustomAboutUsTeamMember(member) && Boolean(extractMemberImage(member))
  );
  const idHasCustomMembers = idMembersRaw.some(hasCustomAboutUsTeamMember);

  let nextMembers = padMembersToSix(targetMembersRaw);

  if (idHasUploadedTeamPhotos || (mirrorClears && idHasCustomMembers)) {
    // Follow the authoritative Indonesian team roster & uploaded photos, while preserving
    // any English-customized role subtitle when the same person exists in the target language.
    nextMembers = Array.from({ length: 6 }, (_, index) => {
      const idMember = isPlainObject(idMembersRaw[index]) ? idMembersRaw[index] : {};
      if (!hasCustomAboutUsTeamMember(idMember)) {
        return { imageDataUrl: "", title: "", subTitle: "" };
      }

      const idTitle = toText(idMember.title);
      const idSubtitle = extractMemberSubtitle(idMember);
      const idImage = extractMemberImage(idMember);
      const matchedTarget = findMatchingMemberByName(targetMembersRaw, idTitle);
      const matchedTargetImage = matchedTarget ? extractMemberImage(matchedTarget) : "";
      const matchedTargetSubtitle = matchedTarget ? extractMemberSubtitle(matchedTarget) : "";

      return {
        imageDataUrl: idImage || (mirrorClears ? "" : matchedTargetImage),
        title: idTitle,
        subTitle: matchedTargetSubtitle || idSubtitle,
      };
    });
  } else if (idHasCustomMembers) {
    // ID has custom names without photos yet; enrich matching target members by name only
    nextMembers = padMembersToSix(targetMembersRaw).map((targetMember) => {
      const matchedId = findMatchingMemberByName(idMembersRaw, targetMember.title);
      const matchedIdImage = matchedId ? extractMemberImage(matchedId) : "";
      return {
        ...targetMember,
        imageDataUrl: matchedIdImage || targetMember.imageDataUrl,
      };
    });
  }

  return {
    ...targetPayload,
    aboutUs: {
      ...targetAbout,
      pageHeader: {
        ...(isPlainObject(targetAbout.pageHeader) ? targetAbout.pageHeader : {}),
        backgroundImageDataUrl: nextPageHeaderBg,
      },
      topContentRight: {
        ...(isPlainObject(targetAbout.topContentRight) ? targetAbout.topContentRight : {}),
        imageDataUrl: nextTopRightImg,
      },
      contentSection: {
        ...(isPlainObject(targetAbout.contentSection) ? targetAbout.contentSection : {}),
        contentImageDataUrl: nextContentImg,
      },
      ourTeam: {
        ...(isPlainObject(targetAbout.ourTeam) ? targetAbout.ourTeam : {}),
        members: nextMembers,
      },
    },
  };
};
