const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Newsletter = require('../models/Newsletter');
const multer = require('multer');
const path = require('path');

// Multer configuration for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Seules les images sont autorisées'));
  }
});

// Middleware to verify JWT
const verifyToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'Accès non autorisé' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'amaya-secret-key');
    req.adminId = decoded.id;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token invalide' });
  }
};

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const admin = await Admin.findOne({ email });
    
    if (!admin || !(await admin.comparePassword(password))) {
      return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
    }
    
    const token = jwt.sign(
      { id: admin._id, email: admin.email },
      process.env.JWT_SECRET || 'amaya-secret-key',
      { expiresIn: '7d' }
    );
    
    res.json({
      token,
      admin: {
        id: admin._id,
        email: admin.email,
        name: admin.name
      }
    });
    
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la connexion', error: error.message });
  }
});

// Get dashboard stats
router.get('/stats', verifyToken, async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const newOrders = await Order.countDocuments({ status: 'nouvelle' });
    const totalProducts = await Product.countDocuments({ isActive: true });
    const newsletterSubscribers = await Newsletter.countDocuments({ isActive: true });
    
    // Calculate revenue (this month)
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const monthlyOrders = await Order.find({
      createdAt: { $gte: startOfMonth },
      status: { $ne: 'annulee' }
    });
    const monthlyRevenue = monthlyOrders.reduce((sum, order) => sum + order.total, 0);
    
    // Top products
    const topProducts = await Product.find({ isActive: true })
      .sort({ orderCount: -1 })
      .limit(5);
    
    res.json({
      totalOrders,
      newOrders,
      totalProducts,
      newsletterSubscribers,
      monthlyRevenue,
      topProducts
    });
    
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la récupération des statistiques', error: error.message });
  }
});

// Get all orders
router.get('/orders', verifyToken, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    
    let query = {};
    if (status) query.status = status;
    
    const orders = await Order.find(query)
      .populate('items.product')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const count = await Order.countDocuments(query);
    
    res.json({
      orders,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      total: count
    });
    
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la récupération des commandes', error: error.message });
  }
});

// Update order status
router.patch('/orders/:id', verifyToken, async (req, res) => {
  try {
    const { status, paymentStatus } = req.body;
    
    const order = await Order.findById(req.params.id);
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    if (status) order.status = status;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    
    await order.save();
    
    res.json({ message: 'Commande mise à jour', order });
    
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la mise à jour', error: error.message });
  }
});

// Get all products (admin)
router.get('/products', verifyToken, async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la récupération des produits', error: error.message });
  }
});

// Create product
router.post('/products', verifyToken, async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json({ message: 'Produit créé', product });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la création du produit', error: error.message });
  }
});

// Update product
router.patch('/products/:id', verifyToken, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    if (!product) {
      return res.status(404).json({ message: 'Produit non trouvé' });
    }
    
    res.json({ message: 'Produit mis à jour', product });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la mise à jour', error: error.message });
  }
});

// Delete product (soft delete)
router.delete('/products/:id', verifyToken, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    
    if (!product) {
      return res.status(404).json({ message: 'Produit non trouvé' });
    }
    
    res.json({ message: 'Produit désactivé' });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la suppression', error: error.message });
  }
});

// Upload image
router.post('/upload', verifyToken, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Aucune image fournie' });
    }
    
    const imageUrl = `/uploads/${req.file.filename}`;
    res.json({ imageUrl });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors du téléchargement', error: error.message });
  }
});

// Get newsletter subscribers
router.get('/newsletter', verifyToken, async (req, res) => {
  try {
    const subscribers = await Newsletter.find({ isActive: true }).sort({ createdAt: -1 });
    res.json(subscribers);
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la récupération', error: error.message });
  }
});

// Seed products (development only)
router.post('/seed-products', async (req, res) => {
  try {
    const Product = require('../models/Product');
    
    // Product data
    const products = [
      {
        name: "Bracelet Ligne d'Or",
        slug: "bracelet-ligne-dor",
        collection: "Née de la Terre",
        shortDescription: "Un éclat bronze, doux comme la terre",
        description: "Un bracelet délicat qui capture l'essence de la terre, avec sa finition bronze douce qui évoque les paysages naturels. Porté seul ou superposé, il apporte une touche d'élégance minimaliste à votre poignet.",
        price: 24,
        priceWithDelivery: 31,
        deliveryPrice: 7,
        category: "Bracelet",
        material: "Acier inoxydable plaqué bronze",
        details: {
          adjustable: true,
          size: "Ajustable 16-20cm",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/bracelet-ligne-dor-1.png", alt: "Bracelet Ligne d'Or" },
          { url: "/images/products/bracelet-ligne-dor-2.png", alt: "Bracelet Ligne d'Or porté" },
          { url: "/images/products/bracelet-ligne-dor-3.png", alt: "Bracelet Ligne d'Or détail" }
        ],
        isFeatured: true,
        isActive: true,
        displayOrder: 1
      },
      {
        name: "Boucles Auréole",
        slug: "boucles-aureole",
        collection: "Née de la Terre",
        shortDescription: "Deux cercles de lumière, nés du calme et du soleil",
        description: "Ces boucles d'oreilles circulaires capturent la douceur du soleil couchant. Leur forme pure et minimaliste reflète la sérénité et la lumière naturelle, parfaites pour sublimer votre visage avec élégance.",
        price: 23,
        priceWithDelivery: 30,
        deliveryPrice: 7,
        category: "Boucles d'oreilles",
        material: "Acier inoxydable doré",
        details: {
          adjustable: false,
          size: "Diamètre 2cm",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/boucles-aureole-1.png", alt: "Boucles Auréole" },
          { url: "/images/products/boucles-aureole-2.png", alt: "Boucles Auréole portées" },
          { url: "/images/products/boucles-aureole-3.png", alt: "Boucles Auréole détail" }
        ],
        isFeatured: true,
        isActive: true,
        displayOrder: 2
      },
      {
        name: "Bague Nœud Solaire",
        slug: "bague-noeud-solaire",
        collection: "Née de la Terre",
        shortDescription: "Une bague sculptée comme une étreinte de la terre",
        description: "Inspirée des formes organiques de la nature, cette bague unique évoque un nœud façonné par le temps et les éléments. Sa texture sculptée apporte une dimension artistique à votre style.",
        price: 23,
        priceWithDelivery: 30,
        deliveryPrice: 7,
        category: "Bague",
        material: "Acier inoxydable doré",
        details: {
          adjustable: true,
          size: "Ajustable 52-58",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/bague-noeud-solaire-1.png", alt: "Bague Nœud Solaire" },
          { url: "/images/products/bague-noeud-solaire-2.png", alt: "Bague Nœud Solaire portée" },
          { url: "/images/products/bague-noeud-solaire-3.png", alt: "Bague Nœud Solaire détail" }
        ],
        isActive: true,
        displayOrder: 3
      },
      {
        name: "Filon Sacré",
        slug: "filon-sacre",
        collection: "Née de la Terre",
        shortDescription: "Inspiré des cristaux cachés au cœur des montagnes, ce bracelet révèle une lumière douce et minérale",
        description: "Tel un trésor enfoui dans les profondeurs de la terre, ce bracelet capture l'éclat subtil des cristaux naturels. Sa finition délicate évoque la beauté brute et précieuse des minéraux.",
        price: 23,
        priceWithDelivery: 30,
        deliveryPrice: 7,
        category: "Bracelet",
        material: "Acier inoxydable plaqué or",
        details: {
          adjustable: true,
          size: "Ajustable 16-20cm",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/filon-sacre-1.png", alt: "Filon Sacré" },
          { url: "/images/products/filon-sacre-2.png", alt: "Filon Sacré porté" },
          { url: "/images/products/filon-sacre-3.png", alt: "Filon Sacré détail" }
        ],
        isActive: true,
        displayOrder: 4
      },
      {
        name: "Boucles Étoile de Terre",
        slug: "boucles-etoile-de-terre",
        collection: "Née de la Terre",
        shortDescription: "Inspirées par les trésors marins façonnés par le temps, ces boucles en acier doré capturent la beauté brute de la nature",
        description: "Comme des coquillages polis par les vagues, ces boucles d'oreilles uniques célèbrent les formes organiques créées par la nature. Leur texture authentique apporte une touche d'originalité raffinée.",
        price: 20,
        priceWithDelivery: 27,
        deliveryPrice: 7,
        category: "Boucles d'oreilles",
        material: "Acier inoxydable doré",
        details: {
          adjustable: false,
          size: "3cm de longueur",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/boucles-etoile-terre-1.png", alt: "Boucles Étoile de Terre" },
          { url: "/images/products/boucles-etoile-terre-2.png", alt: "Boucles Étoile de Terre portées" }
        ],
        isActive: true,
        displayOrder: 5
      },
      {
        name: "Boucles Soléa",
        slug: "boucles-solea",
        collection: "Née de la Terre",
        shortDescription: "Inspirées des ondulations du soleil et des formes organiques de la nature",
        description: "Ces boucles d'oreilles évoquent les rayons du soleil qui dansent sur l'eau. Leur design fluide et ondulé capture le mouvement et la lumière avec une élégance naturelle.",
        price: 20,
        priceWithDelivery: 27,
        deliveryPrice: 7,
        category: "Boucles d'oreilles",
        material: "Acier inoxydable doré",
        details: {
          adjustable: false,
          size: "2.5cm de longueur",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/boucles-solea-1.png", alt: "Boucles Soléa" },
          { url: "/images/products/boucles-solea-2.png", alt: "Boucles Soléa portées" }
        ],
        isActive: true,
        displayOrder: 6
      },
      {
        name: "Bague Je suis à Toi",
        slug: "bague-je-suis-a-toi",
        collection: "You Are Mine",
        shortDescription: "Deux bagues, deux présences : l'une est la lune, l'autre en garde la trace – ensemble, elles murmurent Je suis à toi",
        description: "Un duo de bagues qui symbolise l'union parfaite. L'une représente la pleine lune, l'autre son reflet – ensemble, elles forment un message d'amour intemporel. À porter ensemble ou séparément.",
        price: 35,
        priceWithDelivery: 42,
        deliveryPrice: 7,
        category: "Bague",
        material: "Acier inoxydable doré",
        details: {
          adjustable: true,
          size: "Lot de 2 bagues ajustables 52-58",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/bague-je-suis-a-toi-1.png", alt: "Bague Je suis à Toi" },
          { url: "/images/products/bague-je-suis-a-toi-2.png", alt: "Bague Je suis à Toi portée" },
          { url: "/images/products/bague-je-suis-a-toi-3.png", alt: "Bague Je suis à Toi détail" }
        ],
        isFeatured: true,
        isActive: true,
        displayOrder: 7
      },
      {
        name: "Pour Toi",
        slug: "pour-toi",
        collection: "You Are Mine",
        shortDescription: "Une bague offerte par amour, pour celui qu'elle choisit chaque jour",
        description: "Cette bague délicate est un symbole d'engagement quotidien. Plus qu'un bijou, c'est une promesse, un choix conscient renouvelé chaque matin. Pour celle qui aime avec intention.",
        price: 23,
        priceWithDelivery: 30,
        deliveryPrice: 7,
        category: "Bague",
        material: "Acier inoxydable doré",
        details: {
          adjustable: true,
          size: "Ajustable 52-58",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/bague-pour-toi-1.png", alt: "Pour Toi" },
          { url: "/images/products/bague-pour-toi-2.png", alt: "Pour Toi portée" },
          { url: "/images/products/bague-pour-toi-3.png", alt: "Pour Toi détail" }
        ],
        isFeatured: true,
        isActive: true,
        displayOrder: 8
      },
      {
        name: "Collier Perle de Lune",
        slug: "collier-perle-de-lune",
        collection: "You Are Mine",
        shortDescription: "Des perles nées du silence de la mer",
        description: "Un collier délicat orné de perles naturelles qui évoquent la sérénité des fonds marins. Chaque perle raconte une histoire de calme et de beauté intemporelle.",
        price: 26,
        priceWithDelivery: 33,
        deliveryPrice: 7,
        category: "Collier",
        material: "Perles d'eau douce, chaîne en acier doré",
        details: {
          adjustable: true,
          size: "Longueur ajustable 40-45cm",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/collier-perle-lune-1.png", alt: "Collier Perle de Lune" },
          { url: "/images/products/collier-perle-lune-2.png", alt: "Collier Perle de Lune porté" },
          { url: "/images/products/collier-perle-lune-3.png", alt: "Collier Perle de Lune détail" }
        ],
        isFeatured: true,
        isActive: true,
        displayOrder: 9
      },
      {
        name: "Cœur Délicat",
        slug: "coeur-delicat",
        collection: "You Are Mine",
        shortDescription: "De petites créoles dorées sublimées par un pendentif cœur, symbole d'amour délicat et intemporel",
        description: "Ces boucles d'oreilles combinent la modernité des créoles avec le romantisme du cœur. Un bijou qui murmure l'amour avec discrétion et élégance.",
        price: 23,
        priceWithDelivery: 30,
        deliveryPrice: 7,
        category: "Boucles d'oreilles",
        material: "Acier inoxydable doré",
        details: {
          adjustable: false,
          size: "Créoles 1.5cm + pendentif cœur 0.8cm",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/coeur-delicat-1.png", alt: "Cœur Délicat" },
          { url: "/images/products/coeur-delicat-2.png", alt: "Cœur Délicat porté" },
          { url: "/images/products/coeur-delicat-3.png", alt: "Cœur Délicat détail" }
        ],
        isActive: true,
        displayOrder: 10
      },
      {
        name: "Cœur Lié",
        slug: "coeur-lie",
        collection: "You Are Mine",
        shortDescription: "Une bague délicate où chaque cœur s'entrelace, symbole d'un lien qui unit et ne se défait jamais",
        description: "Cette bague unique célèbre les liens indéfectibles. Deux cœurs entrelacés forment un ensemble harmonieux, rappelant que l'amour véritable unit sans emprisonner.",
        price: 15,
        priceWithDelivery: 22,
        deliveryPrice: 7,
        category: "Bague",
        material: "Acier inoxydable doré",
        details: {
          adjustable: false,
          size: "Tailles disponibles: 52, 54, 56, 58",
          care: "Éviter le contact avec l'eau et les parfums. Nettoyer délicatement avec un chiffon doux."
        },
        images: [
          { url: "/images/products/coeur-lie-1.png", alt: "Cœur Lié" },
          { url: "/images/products/coeur-lie-2.png", alt: "Cœur Lié porté" }
        ],
        variants: [
          { name: "Taille", value: "52" },
          { name: "Taille", value: "54" },
          { name: "Taille", value: "56" },
          { name: "Taille", value: "58" }
        ],
        isActive: true,
        displayOrder: 11
      },
      {
        name: "J'adore être célibataire",
        slug: "jadore-etre-celibataire",
        collection: "You Are Mine",
        shortDescription: "Deux bracelets délicats, l'un en perles rose poudré avec un cœur scintillant, l'autre en ruban velours rouge orné d'un cœur doré, célébrant l'amour de soi, la liberté et l'élégance assumée",
        description: "Un duo de bracelets qui célèbre l'indépendance et l'amour de soi. Le premier, orné de perles rose poudré et d'un cœur scintillant, évoque la douceur. Le second, en velours rouge avec un cœur doré, affirme la confiance. Ensemble ou séparément, ils sont un manifeste de liberté et d'élégance.",
        price: 27,
        priceWithDelivery: 34,
        deliveryPrice: 7,
        category: "Bracelet",
        material: "Perles naturelles, velours, acier doré",
        details: {
          adjustable: true,
          size: "Lot de 2 bracelets ajustables 16-20cm",
          care: "Éviter le contact avec l'eau. Le bracelet en velours nécessite un entretien délicat."
        },
        images: [
          { url: "/images/products/jadore-etre-celibataire-1.png", alt: "J'adore être célibataire" },
          { url: "/images/products/jadore-etre-celibataire-2.png", alt: "J'adore être célibataire porté" }
        ],
        isFeatured: true,
        isActive: true,
        displayOrder: 12
      }
    ];
    
    // Clear and insert
    await Product.deleteMany({});
    await Product.insertMany(products);
    
    res.json({ 
      message: 'Base de données initialisée',
      count: products.length 
    });
    
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors du seed', error: error.message });
  }
});

// Create initial admin (one-time setup)
router.post('/setup-admin', async (req, res) => {
  try {
    const { email, password, secretKey } = req.body;
    
    // Simple security check
    if (secretKey !== 'amaya-setup-2024') {
      return res.status(403).json({ message: 'Secret key invalide' });
    }
    
    // Check if admin exists
    const existingAdmin = await Admin.findOne({ email });
    
    if (existingAdmin) {
      // Update password
      existingAdmin.password = password;
      existingAdmin.name = 'Amaya Admin';
      await existingAdmin.save();
      return res.json({ message: 'Admin mis à jour', email });
    }
    
    // Create new admin
    const admin = new Admin({
      email,
      password,
      name: 'Amaya Admin',
      role: 'admin'
    });
    
    await admin.save();
    
    res.status(201).json({ 
      message: 'Admin créé avec succès',
      email: admin.email
    });
    
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la création', error: error.message });
  }
});

module.exports = router;
