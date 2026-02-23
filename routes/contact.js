const express = require('express');
const router = express.Router();
const { sendContactEmail } = require('../utils/email');

// Send contact message
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, message } = req.body;
    
    if (!name || !email || !message) {
      return res.status(400).json({ message: 'Veuillez remplir tous les champs requis' });
    }
    
    // Send email to admin
    await sendContactEmail({ name, email, phone, message });
    
    res.json({ message: 'Message envoyé avec succès. Nous vous répondrons rapidement.' });
    
  } catch (error) {
    console.error('Contact error:', error);
    res.status(500).json({ message: 'Erreur lors de l\'envoi du message', error: error.message });
  }
});

module.exports = router;
