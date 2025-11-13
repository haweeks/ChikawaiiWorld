const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

const serviceAccount = require('../serviceAccountKey.json'); 

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});
const db = admin.firestore();

async function run() {
  const file = path.join(__dirname, '..', 'Site', 'products.json'); 
  const raw = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(raw);

  const items = Array.isArray(data) ? data : (data.products || []);

  console.log('Importing', items.length, 'products...');
  for (const p of items) {

    const id = p.id ? String(p.id) : undefined;
    const docRef = id ? db.collection('products').doc(id) : db.collection('products').doc();
    await docRef.set({
      title: p.title || p.name || p.title,
      description: p.description || p.desc || '',
      price: Number(p.price || 0),
      category: p.category || p.category || '',
      images: p.images || p.imgs || (p.image ? [p.image] : []),
      sku: p.sku || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    console.log('Imported', p.title || id);
  }
  console.log('Done.');
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
