process.env.NODE_ENV = 'production';

const config = require('../app.json').expo;
require('../app.config.js')({ config });
