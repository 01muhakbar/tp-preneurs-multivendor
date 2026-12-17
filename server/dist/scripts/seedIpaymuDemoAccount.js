import "dotenv/config";
import bcrypt from "bcrypt";
import { User, UserAddress, sequelize } from "../models/index.js";
const DEMO_EMAIL = (process.env.IPAYMU_DEMO_EMAIL || "demo.ipaymu@tppreneurs.com")
    .trim()
    .toLowerCase();
const DEMO_PASSWORD = process.env.IPAYMU_DEMO_PASSWORD || "IpaymuDemo#2026";
const DEMO_NAME = process.env.IPAYMU_DEMO_NAME || "Tim Verifikasi iPaymu (Demo)";
const DEMO_PHONE = process.env.IPAYMU_DEMO_PHONE || "081234567890";
async function seedIpaymuDemoAccount() {
    await sequelize.authenticate();
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    let user = await User.findOne({ where: { email: DEMO_EMAIL } });
    let action = "created";
    if (!user) {
        user = await User.create({
            name: DEMO_NAME,
            email: DEMO_EMAIL,
            password: passwordHash,
            phoneNumber: DEMO_PHONE,
            role: "customer",
            status: "active",
            isPublished: true,
        });
    }
    else {
        action = "updated";
        await user.update({
            name: DEMO_NAME,
            password: passwordHash,
            phoneNumber: DEMO_PHONE,
            role: "customer",
            status: "active",
            isPublished: true,
        });
    }
    const userId = Number(user.id);
    const existingAddress = await UserAddress.findOne({
        where: { userId, isPrimary: true },
    });
    if (!existingAddress) {
        await UserAddress.create({
            userId,
            fullName: DEMO_NAME,
            phoneNumber: DEMO_PHONE,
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
    console.log("==========================================================");
    console.log(`[seed:ipaymu-demo] Demo buyer account ${action} successfully!`);
    console.log(`  User ID  : ${userId}`);
    console.log(`  Login URL: https://tppreneurs.com/auth/login`);
    console.log(`  Email    : ${DEMO_EMAIL}`);
    console.log(`  Password : ${DEMO_PASSWORD}`);
    console.log(`  Role     : customer (active, primary shipping address ready)`);
    console.log("==========================================================");
}
seedIpaymuDemoAccount()
    .catch((error) => {
    console.error("[seed:ipaymu-demo] Failed:", error);
    process.exitCode = 1;
})
    .finally(async () => {
    await sequelize.close();
});
