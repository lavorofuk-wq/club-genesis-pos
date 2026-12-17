'use strict';

const { getAuth } = require('firebase-admin/auth');
const { getApp } = require('../dev-server/hosted-auth.cjs');
const { createHandler } = require('../dev-server/hosted.cjs');
const config = require('../hosted-config.json');

module.exports = process.env.VERCEL_ENV === 'production'
  ? require('../server/cashier.cjs').createProductionHandler()
  : createHandler({ config, getApp, getAuth });
