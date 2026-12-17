import "dotenv/config";
import { sequelize } from "../models/index.js";
import { seedHelpCenterData } from "../services/helpCenterSeed.service.js";
async function main() {
    const forceUpsert = process.argv.includes("--upsert");
    await sequelize.authenticate();
    const result = await seedHelpCenterData({ forceUpsert });
    console.log(`[seedHelpCenter] Done. categoriesCreated=${result.categoriesCreated}, articlesCreated=${result.articlesCreated}, forceUpsert=${forceUpsert}`);
    await sequelize.close();
}
main().catch((err) => {
    console.error("[seedHelpCenter] Failed:", err);
    process.exit(1);
});
