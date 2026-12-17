"use strict";

async function tableExists(queryInterface, tableName) {
  try {
    await queryInterface.describeTable(tableName);
    return true;
  } catch {
    return false;
  }
}

async function indexExists(queryInterface, tableName, indexName) {
  try {
    const indexes = await queryInterface.showIndex(tableName);
    return indexes.some((index) => String(index.name || "") === indexName);
  } catch {
    return false;
  }
}

async function addIndexIfMissing(queryInterface, tableName, fields, options) {
  if (await indexExists(queryInterface, tableName, options.name)) return;
  await queryInterface.addIndex(tableName, fields, options);
}

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. help_categories
    if (!(await tableExists(queryInterface, "help_categories"))) {
      await queryInterface.createTable("help_categories", {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        slug: {
          type: Sequelize.STRING(120),
          allowNull: false,
          unique: true,
        },
        name_id: {
          type: Sequelize.STRING(160),
          allowNull: false,
        },
        name_en: {
          type: Sequelize.STRING(160),
          allowNull: false,
        },
        description_id: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        description_en: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        icon: {
          type: Sequelize.STRING(64),
          allowNull: false,
          defaultValue: "CircleHelp",
        },
        sort_order: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        is_active: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true,
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
      });
    }

    await addIndexIfMissing(queryInterface, "help_categories", ["is_active", "sort_order"], {
      name: "idx_help_categories_active_order",
    });

    // 2. help_articles
    if (!(await tableExists(queryInterface, "help_articles"))) {
      await queryInterface.createTable("help_articles", {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        category_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          references: {
            model: "help_categories",
            key: "id",
          },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT",
        },
        slug: {
          type: Sequelize.STRING(180),
          allowNull: false,
          unique: true,
        },
        tag_id: {
          type: Sequelize.STRING(80),
          allowNull: true,
        },
        tag_en: {
          type: Sequelize.STRING(80),
          allowNull: true,
        },
        title_id: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        title_en: {
          type: Sequelize.STRING(255),
          allowNull: false,
        },
        summary_id: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        summary_en: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        content_html_id: {
          type: Sequelize.TEXT("medium"),
          allowNull: false,
        },
        content_html_en: {
          type: Sequelize.TEXT("medium"),
          allowNull: false,
        },
        keywords: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        cta_label_id: {
          type: Sequelize.STRING(120),
          allowNull: true,
        },
        cta_label_en: {
          type: Sequelize.STRING(120),
          allowNull: true,
        },
        cta_url: {
          type: Sequelize.STRING(255),
          allowNull: true,
        },
        sort_order: {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        is_featured: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        },
        status: {
          type: Sequelize.ENUM("DRAFT", "PUBLISHED", "ARCHIVED"),
          allowNull: false,
          defaultValue: "PUBLISHED",
        },
        view_count: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        helpful_yes_count: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        helpful_no_count: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
        },
        published_at: {
          type: Sequelize.DATE,
          allowNull: true,
        },
        created_by: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
          references: {
            model: "users",
            key: "id",
          },
          onUpdate: "CASCADE",
          onDelete: "SET NULL",
        },
        updated_by: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
          references: {
            model: "users",
            key: "id",
          },
          onUpdate: "CASCADE",
          onDelete: "SET NULL",
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
      });
    }

    await addIndexIfMissing(
      queryInterface,
      "help_articles",
      ["category_id", "status", "sort_order"],
      { name: "idx_help_articles_category_status_order" }
    );
    await addIndexIfMissing(queryInterface, "help_articles", ["is_featured", "status"], {
      name: "idx_help_articles_featured_status",
    });

    // 3. help_feedbacks
    if (!(await tableExists(queryInterface, "help_feedbacks"))) {
      await queryInterface.createTable("help_feedbacks", {
        id: {
          type: Sequelize.INTEGER.UNSIGNED,
          autoIncrement: true,
          primaryKey: true,
          allowNull: false,
        },
        article_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          references: {
            model: "help_articles",
            key: "id",
          },
          onUpdate: "CASCADE",
          onDelete: "CASCADE",
        },
        is_helpful: {
          type: Sequelize.BOOLEAN,
          allowNull: false,
        },
        reason: {
          type: Sequelize.STRING(120),
          allowNull: true,
        },
        comment: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
        lang: {
          type: Sequelize.STRING(10),
          allowNull: false,
          defaultValue: "id",
        },
        user_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true,
          references: {
            model: "users",
            key: "id",
          },
          onUpdate: "CASCADE",
          onDelete: "SET NULL",
        },
        visitor_hash: {
          type: Sequelize.STRING(64),
          allowNull: true,
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
        },
      });
    }

    await addIndexIfMissing(queryInterface, "help_feedbacks", ["article_id", "created_at"], {
      name: "idx_help_feedbacks_article_created",
    });
    await addIndexIfMissing(queryInterface, "help_feedbacks", ["is_helpful"], {
      name: "idx_help_feedbacks_is_helpful",
    });
  },

  async down(queryInterface) {
    if (await tableExists(queryInterface, "help_feedbacks")) {
      await queryInterface.dropTable("help_feedbacks");
    }
    if (await tableExists(queryInterface, "help_articles")) {
      await queryInterface.dropTable("help_articles");
    }
    if (await tableExists(queryInterface, "help_categories")) {
      await queryInterface.dropTable("help_categories");
    }
  },
};
