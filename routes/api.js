'use strict';

// const axios = require('axios');
const crypto = require('crypto');
let XMLHttpRequest = require('xmlhttprequest').XMLHttpRequest;


module.exports = function (app) {

  // In-memory store for likes
  const likesDB = {}; // { STOCK: Set of hashed IPs }

  // Anonymize IPs so we don’t store raw addresses
  function anonymizeIP(ip) {
    return crypto.createHash('sha256').update(ip).digest('hex');
  }

  // Fetch stock data from FCC proxy
  async function getStockData(symbol) {
    // const url = `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${symbol}/quote`;
    // const res = await axios.get(url);
    // return {
    //   stock: res.data.symbol,
    //   price: res.data.latestPrice
    // };

    return new Promise((resolve, reject) => {
      const url = `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${symbol}/quote`;
      const xhr = new XMLHttpRequest();

      xhr.open('GET', url, true);

      xhr.onreadystatechange = function () {
        if (xhr.readyState === 4) {
          if (xhr.status === 200) {
            try {
              const data = JSON.parse(xhr.responseText);
              resolve({
                stock: data.symbol,
                price: data.latestPrice
              });
            } catch (err) {
              reject(err);
            }
          } else {
            reject(new Error(`Request failed with status ${xhr.status}`));
          }
        }
      };

      xhr.send();
    });
  }

// Main API route
  app.get('/api/stock-prices', async (req, res) => {
    try {
      const { stock, like } = req.query;
      if (!stock) return res.status(400).json({ error: 'Stock symbol required' });

      const ip = anonymizeIP(req.ip);
      // const stocks = Array.isArray(stock) ? stock : [stock];
      const stocks = Array.isArray(stock) ? stock.map(s => s.toUpperCase()) : [stock.toUpperCase()];

      // Fetch data for one or two stocks
      // const results = await Promise.all(stocks.map(s => getStockData(s)));
      const results = await Promise.all(stocks.map(s => getStockData(s)));

      results.forEach(result => {
        const symbol = result.stock;
        likesDB[symbol] = likesDB[symbol] || new Set();
        if (like === 'true') likesDB[symbol].add(ip);
        result.likes = likesDB[symbol].size;
      });

      if (results.length === 2) {
        const [a, b] = results;
        return res.json({
          stockData: [
            { stock: a.stock, price: a.price, rel_likes: a.likes - b.likes },
            { stock: b.stock, price: b.price, rel_likes: b.likes - a.likes }
          ]
        });
      } else {
        return res.json({
          stockData: {
            stock: results[0].stock,
            price: results[0].price,
            likes: results[0].likes
          }
        });
      }
    } catch (err) {
      // console.error(err);
      console.error('Error fetching stock data:', err.message);
      res.status(500).json({ error: 'Error fetching stock data' });
    }
  
  });
    
};
