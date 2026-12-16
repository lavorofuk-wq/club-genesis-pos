'use strict';

const { getAuth } = require('firebase-admin/auth');
const { getApp } = require('../dev-server/hosted-auth.cjs');
const { createHandler } = require('../dev-server/hosted.cjs');
const config = require('../hosted-config.json');

module.exports = createHandler({ config, getApp, getAuth });
