const express = require('express');
const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const SQUARE_ACCESS_TOKEN = process.env.SQUARE_ACCESS_TOKEN || '';
const SQUARE_VERSION = process.env.SQUARE_VERSION || '2026-07-15';
const MAX_PLAYERS = 12;
const EXPECTED_AMOUNT = 1000; // $10.00 in cents

const db = new Database(process.env.DB_PATH || 'victory-zone.db');
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS pending (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  square_payment_id TEXT NOT NULL UNIQUE,
  square_order_id TEXT,
  amount INTEGER NOT NULL,
  created_at TEXT NOT NULL
);`);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function countConfirmed(){
  return db.prepare('SELECT COUNT(*) AS c FROM reservations').get().c;
}

app.get('/api/game', (req,res)=>{
  const players=db.prepare('SELECT name, created_at FROM reservations ORDER BY id ASC').all();
  res.json({confirmedCount:players.length,maxPlayers:MAX_PLAYERS,minPlayers:8,players});
});

app.post('/api/pending',(req,res)=>{
  const name=String(req.body?.name||'').trim().slice(0,70);
  const phone=String(req.body?.phone||'').trim().slice(0,25);
  if(!name || !phone) return res.status(400).json({error:'Name and phone are required.'});
  if(countConfirmed() >= MAX_PLAYERS) return res.status(409).json({error:'This pickup game is full.'});
  const id=crypto.randomUUID();
  db.prepare('INSERT INTO pending (id,name,phone,created_at) VALUES (?,?,?,?)')
    .run(id,name,phone,new Date().toISOString());
  res.json({pendingId:id});
});

async function squareGet(endpoint){
  if(!SQUARE_ACCESS_TOKEN) throw new Error('Square access token is not configured on the server.');
  const r=await fetch(`https://connect.squareup.com${endpoint}`,{
    headers:{'Authorization':`Bearer ${SQUARE_ACCESS_TOKEN}`,'Square-Version':SQUARE_VERSION,'Content-Type':'application/json'}
  });
  const data=await r.json();
  if(!r.ok) throw new Error(data.errors?.[0]?.detail || 'Square API request failed.');
  return data;
}

app.post('/api/verify', async (req,res)=>{
  try{
    const pendingId=String(req.body?.pendingId||'');
    let paymentId=String(req.body?.paymentId||'');
    const orderId=String(req.body?.orderId||'');
    const pending=db.prepare('SELECT * FROM pending WHERE id=?').get(pendingId);
    if(!pending) return res.status(404).json({error:'Signup session was not found. Please start again.'});

    // A generic Square link must redirect back with an order/payment identifier.
    // If only orderId is present, retrieve the order and use its tender/payment id where available.
    if(!paymentId && orderId){
      const od=await squareGet(`/v2/orders/${encodeURIComponent(orderId)}`);
      const tenders=od.order?.tenders || [];
      paymentId=tenders[0]?.payment_id || tenders[0]?.id || '';
    }
    if(!paymentId) return res.status(400).json({error:'Square did not return a payment ID. Check the Payment Link redirect configuration.'});

    const pd=await squareGet(`/v2/payments/${encodeURIComponent(paymentId)}`);
    const p=pd.payment;
    if(!p || p.status !== 'COMPLETED')
      return res.status(402).json({error:'Payment has not been completed. No spot was reserved.'});
    if((p.amount_money?.amount || 0) !== EXPECTED_AMOUNT || p.amount_money?.currency !== 'USD')
      return res.status(400).json({error:'The verified payment was not the required $10.00 USD.'});
    if(countConfirmed() >= MAX_PLAYERS)
      return res.status(409).json({error:'Payment was received, but the game is already full. Please contact Victory Zone for a refund or assistance.'});

    const tx=db.transaction(()=>{
      db.prepare(`INSERT INTO reservations
        (name,phone,square_payment_id,square_order_id,amount,created_at)
        VALUES (?,?,?,?,?,?)`)
        .run(pending.name,pending.phone,p.id,p.order_id||orderId||null,p.amount_money.amount,new Date().toISOString());
      db.prepare('DELETE FROM pending WHERE id=?').run(pendingId);
    });
    tx();
    res.json({ok:true});
  }catch(e){
    if(String(e.message).includes('UNIQUE constraint'))
      return res.status(409).json({error:'That Square payment has already been used to reserve a spot.'});
    console.error(e);
    res.status(500).json({error:e.message || 'Unable to verify payment.'});
  }
});

// Admin endpoint: set ADMIN_KEY in deployment. Use it to reset the weekly game.
app.post('/api/admin/reset',(req,res)=>{
  if(!process.env.ADMIN_KEY || req.header('x-admin-key') !== process.env.ADMIN_KEY)
    return res.status(401).json({error:'Unauthorized'});
  db.prepare('DELETE FROM reservations').run();
  db.prepare('DELETE FROM pending').run();
  res.json({ok:true});
});

app.listen(PORT,()=>console.log(`Victory Zone Pickup app running on port ${PORT}`));
