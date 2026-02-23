const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const { sendOrderConfirmationEmail, sendAdminNotificationEmail } = require('../utils/email');

// Create new order
router.post('/', async (req, res) => {
  try {
    const { customer, items, deliveryMethod, notes } = req.body;
    
    // Validate items
    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Votre panier est vide' });
    }
    
    // Calculate totals
    let subtotal = 0;
    const orderItems = [];
    
    for (const item of items) {
      const product = await Product.findById(item.productId);
      
      if (!product || !product.isActive) {
        return res.status(400).json({ message: `Produit non disponible: ${item.name}` });
      }
      
      const itemPrice = product.price;
      subtotal += itemPrice * item.quantity;
      
      orderItems.push({
        product: product._id,
        name: product.name,
        price: itemPrice,
        quantity: item.quantity,
        variant: item.variant || null
      });
      
      // Update product order count
      product.orderCount += item.quantity;
      await product.save();
    }
    
    const deliveryFee = deliveryMethod === 'livraison' ? 7 : 0;
    const total = subtotal + deliveryFee;
    
    // Generate order number (required by schema; pre('save') runs after validation)
    const orderCount = await Order.countDocuments();
    const orderNumber = `AM${Date.now()}-${String(orderCount + 1).padStart(4, '0')}`;
    
    // Create order
    const order = new Order({
      orderNumber,
      customer,
      items: orderItems,
      deliveryMethod,
      subtotal,
      deliveryFee,
      total,
      notes,
      source: 'website'
    });
    
    await order.save();
    
    // Send confirmation emails
    try {
      await sendOrderConfirmationEmail(order);
      await sendAdminNotificationEmail(order);
    } catch (emailError) {
      console.error('Email error:', emailError);
      // Don't fail the order if email fails
    }
    
    res.status(201).json({
      message: 'Commande créée avec succès',
      orderNumber: order.orderNumber,
      order
    });
    
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ message: 'Erreur lors de la création de la commande', error: error.message });
  }
});

// Get order by order number (for customer)
router.get('/:orderNumber', async (req, res) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber })
      .populate('items.product');
    
    if (!order) {
      return res.status(404).json({ message: 'Commande non trouvée' });
    }
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la récupération de la commande', error: error.message });
  }
});

module.exports = router;
