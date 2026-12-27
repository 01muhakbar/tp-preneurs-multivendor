import assert from "node:assert/strict";
import { syncAboutUsMediaFromIndonesian } from "../services/sharedContracts/aboutUsMediaSync.js";
const idPayload = {
    aboutUs: {
        pageHeader: {
            enabled: true,
            pageTitle: "Tentang TP Preneurs",
            backgroundImageDataUrl: "data:image/webp;base64,ID_HEADER_BG",
        },
        topContentLeft: {
            enabled: true,
            topTitle: "Mengubah tantangan belajar menjadi peluang EdTech",
            topDescription: "Deskripsi Bahasa Indonesia",
        },
        topContentRight: {
            enabled: true,
            imageDataUrl: "data:image/webp;base64,ID_HERO_VISUAL",
        },
        contentSection: {
            enabled: true,
            firstParagraph: "Visi Kami...",
            secondParagraph: "Misi kami...",
            contentImageDataUrl: "data:image/webp;base64,ID_VISION_IMAGE",
        },
        ourTeam: {
            enabled: true,
            title: "Tim Kami",
            description: "Kenali tim TP Preneurs...",
            members: [
                {
                    title: "Dr. Farida Febriati, S.S., M.Si.",
                    subTitle: "Academic Web Consultant",
                    imageDataUrl: "data:image/webp;base64,FARIDA_NEW_YELLOW_BLAZER",
                },
                {
                    title: "Dr. Arnidah, S.Pd., M.Si.",
                    subTitle: "Academic Web Consultant",
                    imageDataUrl: "data:image/webp;base64,ARNIDAH_YELLOW_BLAZER",
                },
                {
                    title: "Maenuddin Bustanil Syah, S.Pd., M.Pd.",
                    subTitle: "Academic Web Consultant",
                    imageDataUrl: "data:image/webp;base64,MAENUDDIN_WHITE_POLO",
                },
                {
                    title: "Dr. Abdul Hakim, S.Pd., M.Si.",
                    subTitle: "Academic Web Consultant",
                    imageDataUrl: "data:image/webp;base64,ABDUL_HAKIM_YELLOW_BLAZER",
                },
                {
                    title: "Indah",
                    subTitle: "Website Development",
                    imageDataUrl: "data:image/webp;base64,INDAH_YELLOW_BLAZER",
                },
                {
                    title: "Yohana Pretyrola Adul",
                    subTitle: "Website Development",
                    imageDataUrl: "data:image/webp;base64,YOHANA_YELLOW_BLAZER",
                },
            ],
        },
    },
};
const enPayload = {
    aboutUs: {
        pageHeader: {
            enabled: true,
            pageTitle: "About TP Preneurs",
            backgroundImageDataUrl: "",
        },
        topContentLeft: {
            enabled: true,
            topTitle: "Turning learning challenges into EdTech opportunities",
            topDescription: "Behind TP Preneur is a team driven by a shared passion...",
        },
        topContentRight: {
            enabled: true,
            imageDataUrl: "data:image/webp;base64,OLD_EN_HERO",
        },
        contentSection: {
            enabled: true,
            firstParagraph: "Our Vision is to become a center of innovation...",
            secondParagraph: "Our mission focuses on collaborative creation...",
            contentImageDataUrl: "data:image/webp;base64,OLD_EN_VISION",
        },
        ourTeam: {
            enabled: true,
            title: "Our Team",
            description: "Get to know the TP Preneurs team who keep our work relevant, useful, and ready to grow.",
            members: [
                {
                    title: "Dr. Farida Febriati, S.S., M.Si.",
                    subTitle: "Academic Web Consultant",
                    imageDataUrl: "data:image/webp;base64,FARIDA_OLD_ORANGE_BLOUSE",
                },
                {
                    title: "Dr. Arnidah, S.Pd., M.Si.",
                    subTitle: "Lead Academic Web Consultant",
                    imageDataUrl: "data:image/webp;base64,ARNIDAH_YELLOW_BLAZER",
                },
                {
                    title: "Dr. Abdul Hakim, S.Pd., M.Si.",
                    subTitle: "Academic Web Consultant",
                    imageDataUrl: "data:image/webp;base64,ABDUL_HAKIM_YELLOW_BLAZER",
                },
                {
                    title: "Satria",
                    subTitle: "Product Specialist & Community Operations",
                    imageDataUrl: "",
                },
                {
                    title: "Fuad",
                    subTitle: "UI/UX Designer & Learning Experience",
                    imageDataUrl: "",
                },
                {
                    title: "Prety",
                    subTitle: "Business Strategy & Partnership Liaison",
                    imageDataUrl: "",
                },
            ],
        },
    },
};
console.log("=== [1] Testing About Us ID -> EN Media & Team Photo Sync ===");
const synced = syncAboutUsMediaFromIndonesian(enPayload, idPayload);
// 1. English prose text MUST remain untouched
assert.equal(synced.aboutUs.pageHeader.pageTitle, "About TP Preneurs");
assert.equal(synced.aboutUs.topContentLeft.topTitle, "Turning learning challenges into EdTech opportunities");
assert.equal(synced.aboutUs.ourTeam.title, "Our Team");
assert.equal(synced.aboutUs.contentSection.firstParagraph, "Our Vision is to become a center of innovation...");
// 2. All main visual assets follow Indonesian (ID) mode
assert.equal(synced.aboutUs.pageHeader.backgroundImageDataUrl, "data:image/webp;base64,ID_HEADER_BG");
assert.equal(synced.aboutUs.topContentRight.imageDataUrl, "data:image/webp;base64,ID_HERO_VISUAL");
assert.equal(synced.aboutUs.contentSection.contentImageDataUrl, "data:image/webp;base64,ID_VISION_IMAGE");
// 3. Team members follow Indonesian roster & latest uploaded photos with zero face/name mismatch
assert.equal(synced.aboutUs.ourTeam.members.length, 6);
assert.equal(synced.aboutUs.ourTeam.members[0].title, "Dr. Farida Febriati, S.S., M.Si.");
assert.equal(synced.aboutUs.ourTeam.members[0].imageDataUrl, "data:image/webp;base64,FARIDA_NEW_YELLOW_BLAZER");
// Customized EN subtitle for same person is preserved
assert.equal(synced.aboutUs.ourTeam.members[1].subTitle, "Lead Academic Web Consultant");
// Slot 3 is Maenuddin with Maenuddin's photo (NOT Dr. Abdul Hakim with Maenuddin's photo!)
assert.equal(synced.aboutUs.ourTeam.members[2].title, "Maenuddin Bustanil Syah, S.Pd., M.Pd.");
assert.equal(synced.aboutUs.ourTeam.members[2].imageDataUrl, "data:image/webp;base64,MAENUDDIN_WHITE_POLO");
// Slot 4 is Dr. Abdul Hakim with Abdul Hakim's photo (NOT Satria!)
assert.equal(synced.aboutUs.ourTeam.members[3].title, "Dr. Abdul Hakim, S.Pd., M.Si.");
assert.equal(synced.aboutUs.ourTeam.members[3].imageDataUrl, "data:image/webp;base64,ABDUL_HAKIM_YELLOW_BLAZER");
// Slots 5 & 6 are Indah & Yohana Pretyrola Adul with their photos (NOT Fuad / Prety!)
assert.equal(synced.aboutUs.ourTeam.members[4].title, "Indah");
assert.equal(synced.aboutUs.ourTeam.members[4].imageDataUrl, "data:image/webp;base64,INDAH_YELLOW_BLAZER");
assert.equal(synced.aboutUs.ourTeam.members[5].title, "Yohana Pretyrola Adul");
assert.equal(synced.aboutUs.ourTeam.members[5].imageDataUrl, "data:image/webp;base64,YOHANA_YELLOW_BLAZER");
console.log("PASS: All 6 team photos, names, hero/vision/header images, and EN prose verified!");
console.log("=== [2] Testing Explicit Clear Mirroring (mirrorClears: true) ===");
const idWithClearedSlot = {
    ...idPayload,
    aboutUs: {
        ...idPayload.aboutUs,
        pageHeader: { ...idPayload.aboutUs.pageHeader, backgroundImageDataUrl: "" },
        ourTeam: {
            ...idPayload.aboutUs.ourTeam,
            members: [
                ...idPayload.aboutUs.ourTeam.members.slice(0, 5),
                { title: "", subTitle: "", imageDataUrl: "" },
            ],
        },
    },
};
const syncedClear = syncAboutUsMediaFromIndonesian(enPayload, idWithClearedSlot, {
    mirrorClears: true,
});
assert.equal(syncedClear.aboutUs.pageHeader.backgroundImageDataUrl, "");
assert.equal(syncedClear.aboutUs.ourTeam.members[5].title, "");
assert.equal(syncedClear.aboutUs.ourTeam.members[5].imageDataUrl, "");
console.log("PASS: Explicit slot/image clear in ID mirrors cleanly to EN!");
console.log("\nALL ABOUT US BILINGUAL MEDIA SYNC TESTS PASSED!");
