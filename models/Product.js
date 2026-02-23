const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true
  },
  collection: {
    type: String,
    required: true,
    enum: ['Née de la Terre', 'You Are Mine']
  },
  description: {
    type: String,
    required: true
  },
  shortDescription: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  priceWithDelivery: {
    type: Number,
    required: true
  },
  deliveryPrice: {
    type: Number,
    default: 7
  },
  images: [{
    url: String,
    alt: String
  }],
  category: {
    type: String,
    enum: ['Bague', 'Bracelet', 'Collier', 'Boucles d\'oreilles'],
    required: true
  },
  material: {
    type: String,
    default: 'Acier inoxydable doré'
  },
  details: {
    adjustable: {
      type: Boolean,
      default: false
    },
    size: String,
    care: {
      type: String,
      default: 'Éviter le contact avec l\'eau et les parfums. Nettoyer délicatement avec un chiffon doux.'
    }
  },
  variants: [{
    name: String,
    value: String,
    priceModifier: {
      type: Number,
      default: 0
    }
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  stock: {
    type: Number,
    default: 100
  },
  views: {
    type: Number,
    default: 0
  },
  orderCount: {
    type: Number,
    default: 0
  },
  displayOrder: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index for search
productSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Product', productSchema);
