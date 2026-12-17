import "dotenv/config";
import { sequelize } from "../models/index.js";
import { IPAYMU_DEMO_EMAIL, IPAYMU_DEMO_PASSWORD, ensureIpaymuDemoAccount, } from "../services/ipaymu/ensureIpaymuDemoAccount.service.js";
async function run() {
    await sequelize.authenticate();
    const result = await ensureIpaymuDemoAccount();
    console.log("==========================================================");
    console.log(`[seed:ipaymu-demo] Demo buyer account ${result.action || "ready"} successfully!`);
    console.log(`  User ID  : ${result.userId}`);
    console.log(`  Login URL: https://tppreneurs.com/auth/login`);
    console.log(`  Email    : ${IPAYMU_DEMO_EMAIL}`);
    console.log(`  Password : ${IPAYMU_DEMO_PASSWORD}`);
    console.log(`  Role     : customer (active, primary shipping address ready)`);
    console.log("==========================================================");
}
run()
    .catch((error) => {
    console.error("[seed:ipaymu-demo] Failed:", error);
    process.exitCode = 1;
})
    .finally(async () => {
    await sequelize.close();
});
