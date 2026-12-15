const request = require('postman-request');
const base_url = 'https://altquick.com/api/v1/';
const market_url_template = 'https://altquick.com/trade/{base}_{coin}';

// initialize the rate limiter to wait 2 seconds between requests to prevent abusing external apis
const rateLimitLib = require('../ratelimit');
const rateLimit = new rateLimitLib.RateLimit(1, 2000, false);

// altquick market symbols are QUOTE_BASE, ex: BTC_42
function market_symbol(coin, exchange) {
  return exchange.toUpperCase() + '_' + coin.toUpperCase();
}

function get_summary(coin, exchange, api_error_msg, cb) {
  const req_url = base_url + 'ticker/24hr?market=' + market_symbol(coin, exchange);

  // pause for 2 seconds before continuing
  rateLimit.schedule(function() {
    request({uri: req_url, json: true}, function (error, response, body) {
      if (error)
        return cb(error, null);
      else if (body == null || body == '' || typeof body !== 'object' || body.market == null)
        return cb(api_error_msg, null);
      else {
        try {
          const summary = {
            'high': parseFloat(body.highPrice) || 0,
            'low': parseFloat(body.lowPrice) || 0,
            'volume': parseFloat(body.volume) || 0,
            'volume_btc': parseFloat(body.quoteVolume) || 0,
            'bid': parseFloat(body.bidPrice) || 0,
            'ask': parseFloat(body.askPrice) || 0,
            'last': parseFloat(body.lastPrice) || 0,
            'change': parseFloat(body.priceChangePercent) || 0
          };

          return cb(null, summary);
        } catch(err) {
          return cb(api_error_msg, null);
        }
      }
    });
  });
}

function get_trades(coin, exchange, api_error_msg, cb) {
  const req_url = base_url + 'trades?market=' + market_symbol(coin, exchange) + '&limit=1000';

  // pause for 2 seconds before continuing
  rateLimit.schedule(function() {
    request({uri: req_url, json: true}, function (error, response, body) {
      if (error)
        return cb(error, null);
      else if (body == null || body == '' || !Array.isArray(body) || body.length == 0)
        return cb(api_error_msg, null);
      else {
        try {
          let trades = [];

          for (let t = 0; t < body.length; t++) {
            trades.push({
              ordertype: body[t].side.toString().toUpperCase(),
              price: parseFloat(body[t].price) || 0,
              quantity: parseFloat(body[t].quantity) || 0,
              // altquick trade timestamps are in milliseconds, the explorer expects seconds
              timestamp: parseInt(body[t].timestamp / 1000)
            });
          }

          return cb(null, trades);
        } catch(err) {
          return cb(api_error_msg, null);
        }
      }
    });
  });
}

function get_orders(coin, exchange, api_error_msg, cb) {
  const req_url = base_url + 'depth?market=' + market_symbol(coin, exchange) + '&limit=100';

  // NOTE: no need to pause here because this is the first api call
  request({uri: req_url, json: true}, function (error, response, body) {
    if (error)
      return cb(error, null, null);
    else if (body == null || body == '' || typeof body !== 'object' || body.bids == null || body.asks == null)
      return cb(api_error_msg, null, null);
    else {
      try {
        let buys = [];
        let sells = [];

        for (let b = 0; b < body.bids.length; b++) {
          buys.push({
            price: parseFloat(body.bids[b].price) || 0,
            quantity: parseFloat(body.bids[b].quantity) || 0
          });
        }

        for (let s = 0; s < body.asks.length; s++) {
          sells.push({
            price: parseFloat(body.asks[s].price) || 0,
            quantity: parseFloat(body.asks[s].quantity) || 0
          });
        }

        return cb(null, buys, sells);
      } catch(err) {
        return cb(api_error_msg, null, null);
      }
    }
  });
}

function get_chartdata(coin, exchange, api_error_msg, cb) {
  const end = Date.now();
  const start = end - 86400000;
  const req_url = base_url + 'klines?market=' + market_symbol(coin, exchange) + '&interval=15m&limit=100';

  // pause for 2 seconds before continuing
  rateLimit.schedule(function() {
    request({uri: req_url, json: true}, function (error, response, body) {
      if (error)
        return cb(error, null);
      else if (body == null || body == '' || !Array.isArray(body))
        return cb(api_error_msg, null);
      else {
        try {
          let chartdata = [];

          for (let c = 0; c < body.length; c++) {
            // only take values more recent than the last 24 hours
            if (parseInt(body[c][0]) > start)
              chartdata.push([
                parseInt(body[c][0]),
                parseFloat(body[c][1]) || 0,
                parseFloat(body[c][2]) || 0,
                parseFloat(body[c][3]) || 0,
                parseFloat(body[c][4]) || 0
              ]);
          }

          return cb(null, chartdata);
        } catch(err) {
          return cb(api_error_msg, null);
        }
      }
    });
  });
}

module.exports = {
  market_name: 'AltQuick',
  market_url_template: market_url_template,
  market_url_case: 'u',
  get_data: function(settings, cb) {
    get_orders(settings.coin, settings.exchange, settings.api_error_msg, function(order_error, buys, sells) {
      if (order_error == null) {
        get_trades(settings.coin, settings.exchange, settings.api_error_msg, function(trade_error, trades) {
          if (trade_error == null) {
            get_summary(settings.coin, settings.exchange, settings.api_error_msg, function(summary_error, stats) {
              if (summary_error == null) {
                get_chartdata(settings.coin, settings.exchange, settings.api_error_msg, function(chart_error, chartdata) {
                  if (chart_error == null)
                    return cb(null, {buys: buys, sells: sells, trades: trades, stats: stats, chartdata: chartdata});
                  else
                    return cb(chart_error, null);
                });
              } else
                return cb(summary_error, null);
            });
          } else
            return cb(trade_error, null);
        });
      } else
        return cb(order_error, null);
    });
  }
};
