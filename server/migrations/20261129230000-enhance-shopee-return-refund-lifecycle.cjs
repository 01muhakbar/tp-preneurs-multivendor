'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tableName = 'suborders';
    const table = await queryInterface.describeTable(tableName);

    const columnsToAdd = [
      {
        name: 'return_requested_amount',
        definition: {
          type: Sequelize.DECIMAL(12, 2),
          allowNull: true,
        },
      },
      {
        name: 'return_seller_offer_amount',
        definition: {
          type: Sequelize.DECIMAL(12, 2),
          allowNull: true,
        },
      },
      {
        name: 'return_approved_refund_amount',
        definition: {
          type: Sequelize.DECIMAL(12, 2),
          allowNull: true,
        },
      },
      {
        name: 'return_buyer_evidence',
        definition: {
          type: Sequelize.JSON,
          allowNull: true,
        },
      },
      {
        name: 'return_seller_evidence',
        definition: {
          type: Sequelize.JSON,
          allowNull: true,
        },
      },
      {
        name: 'return_admin_info_target',
        definition: {
          type: Sequelize.STRING(40),
          allowNull: true,
        },
      },
      {
        name: 'return_admin_info_note',
        definition: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
      },
      {
        name: 'return_courier',
        definition: {
          type: Sequelize.STRING(100),
          allowNull: true,
        },
      },
      {
        name: 'return_tracking_number',
        definition: {
          type: Sequelize.STRING(120),
          allowNull: true,
        },
      },
      {
        name: 'return_shipped_at',
        definition: {
          type: Sequelize.DATE,
          allowNull: true,
        },
      },
      {
        name: 'return_received_by_seller_at',
        definition: {
          type: Sequelize.DATE,
          allowNull: true,
        },
      },
      {
        name: 'return_sla_deadline',
        definition: {
          type: Sequelize.DATE,
          allowNull: true,
        },
      },
      {
        name: 'return_sla_stage',
        definition: {
          type: Sequelize.STRING(50),
          allowNull: true,
        },
      },
      {
        name: 'return_refund_transferred_at',
        definition: {
          type: Sequelize.DATE,
          allowNull: true,
        },
      },
      {
        name: 'return_refund_proof_url',
        definition: {
          type: Sequelize.TEXT,
          allowNull: true,
        },
      },
    ];

    for (const col of columnsToAdd) {
      if (!table[col.name]) {
        await queryInterface.addColumn(tableName, col.name, col.definition);
      }
    }
  },

  async down(queryInterface) {
    const tableName = 'suborders';
    const table = await queryInterface.describeTable(tableName);

    const cols = [
      'return_refund_proof_url',
      'return_refund_transferred_at',
      'return_sla_stage',
      'return_sla_deadline',
      'return_received_by_seller_at',
      'return_shipped_at',
      'return_tracking_number',
      'return_courier',
      'return_admin_info_note',
      'return_admin_info_target',
      'return_seller_evidence',
      'return_buyer_evidence',
      'return_approved_refund_amount',
      'return_seller_offer_amount',
      'return_requested_amount',
    ];

    for (const col of cols) {
      if (table[col]) {
        await queryInterface.removeColumn(tableName, col);
      }
    }
  },
};
