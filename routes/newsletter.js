const express = require('express');
const router = express.Router();
const Newsletter = require('../models/Newsletter');

// Subscribe to newsletter
router.post('/subscribe', async (req, res) => {
  try {
    const { email, firstName } = req.body;
    
    if (!email) {
      return res.status(400).json({ message: 'Email requis' });
    }
    
    // Check if already subscribed
    const existing = await Newsletter.findOne({ email: email.toLowerCase() });
    
    if (existing) {
      if (existing.isActive) {
        return res.status(400).json({ message: 'Cet email est déjà inscrit à notre newsletter' });
      } else {
        // Reactivate subscription
        existing.isActive = true;
        await existing.save();
        return res.json({ message: 'Réinscription réussie ! Merci de votre intérêt.' });
      }
    }
    
    // Create new subscription
    const subscription = new Newsletter({
      email: email.toLowerCase(),
      firstName: firstName || '',
      source: 'website'
    });
    
    await subscription.save();
    
    res.status(201).json({ message: 'Merci pour votre inscription ! Vous recevrez nos prochaines nouveautés.' });
    
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Cet email est déjà inscrit' });
    }
    res.status(500).json({ message: 'Erreur lors de l\'inscription', error: error.message });
  }
});

// Unsubscribe
router.post('/unsubscribe', async (req, res) => {
  try {
    const { email } = req.body;
    
    const subscription = await Newsletter.findOne({ email: email.toLowerCase() });
    
    if (!subscription) {
      return res.status(404).json({ message: 'Email non trouvé' });
    }
    
    subscription.isActive = false;
    await subscription.save();
    
    res.json({ message: 'Désinscription réussie' });
    
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors de la désinscription', error: error.message });
  }
});

module.exports = router;
