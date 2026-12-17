import bcrypt from "bcrypt";
import { Op } from "sequelize";
import { User, UserAddress } from "../../models/index.js";
export const IPAYMU_DEMO_EMAIL = (process.env.IPAYMU_DEMO_EMAIL || "demo.ipaymu@tppreneurs.com")
    .trim()
    .toLowerCase();
export const IPAYMU_DEMO_PASSWORD = process.env.IPAYMU_DEMO_PASSWORD || "IpaymuDemo#2026";
export const IPAYMU_DEMO_NAME = process.env.IPAYMU_DEMO_NAME || "Tim Verifikasi iPaymu (Demo)";
export const IPAYMU_DEMO_PHONE = process.env.IPAYMU_DEMO_PHONE || "085199202601";
const isDemoAccountBootstrapDisabled = () => ["0", "false", "no", "off"].includes(String(process.env.IPAYMU_DEMO_ACCOUNT_ENABLED || "true")
    .trim()
    .toLowerCase());
export async function ensureIpaymuDemoAccount() {
    if (isDemoAccountBootstrapDisabled()) {
        return { skipped: true, email: IPAYMU_DEMO_EMAIL };
    }
    let user = await User.findOne({ where: { email: IPAYMU_DEMO_EMAIL } });
    let action = "unchanged";
    // Check if preferred phone number is already used by another user to avoid unique index conflicts
    const phoneTakenByOther = await User.findOne({
        where: {
            phoneNumber: IPAYMU_DEMO_PHONE,
            ...(user ? { id: { [Op.ne]: user.id } } : {}),
        },
        attributes: ["id"],
    });
    const safePhone = phoneTakenByOther ? null : IPAYMU_DEMO_PHONE;
    if (!user) {
        const passwordHash = await bcrypt.hash(IPAYMU_DEMO_PASSWORD, 10);
        user = await User.create({
            name: IPAYMU_DEMO_NAME,
            email: IPAYMU_DEMO_EMAIL,
            password: passwordHash,
            phoneNumber: safePhone,
            role: "customer",
            status: "active",
            isPublished: true,
        });
        action = "created";
    }
    else {
        const passwordMatches = await bcrypt
            .compare(IPAYMU_DEMO_PASSWORD, String(user.password || ""))
            .catch(() => false);
        const needsUpdate = !passwordMatches ||
            String(user.status || "").toLowerCase() !== "active" ||
            user.isPublished === false ||
            String(user.role || "").toLowerCase() !== "customer";
        if (needsUpdate) {
            const passwordHash = passwordMatches
                ? user.password
                : await bcrypt.hash(IPAYMU_DEMO_PASSWORD, 10);
            await user.update({
                name: user.name || IPAYMU_DEMO_NAME,
                password: passwordHash,
                ...(user.phoneNumber ? {} : { phoneNumber: safePhone }),
                role: "customer",
                status: "active",
                isPublished: true,
            });
            action = "updated";
        }
    }
    const userId = Number(user.id);
    const existingAddress = await UserAddress.findOne({
        where: { userId, isPrimary: true },
    });
    if (!existingAddress) {
        await UserAddress.create({
            userId,
            fullName: IPAYMU_DEMO_NAME,
            phoneNumber: safePhone || "08218866824",
            province: "Sulawesi Selatan",
            city: "Kota Makassar",
            district: "Rappocini",
            postalCode: "90222",
            streetName: "Jl. Tamalate No.1, Bonto Makkio",
            building: "Kampus TP Preneurs",
            houseNumber: "1",
            otherDetails: "Akun demo pengujian transaksi tim verifikasi iPaymu",
            markAs: "OFFICE",
            isPrimary: true,
            isStore: false,
            isReturn: false,
            latitude: -5.1684,
            longitude: 119.4352,
        });
    }
    return {
        action,
        userId,
        email: IPAYMU_DEMO_EMAIL,
    };
}
