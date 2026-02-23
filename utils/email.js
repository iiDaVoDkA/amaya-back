const nodemailer = require('nodemailer');

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: process.env.EMAIL_PORT || 587,
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  });
};

// Send order confirmation to customer
const sendOrderConfirmationEmail = async (order) => {
  const transporter = createTransporter();
  
  const itemsList = order.items.map(item => 
    `<li style="margin-bottom: 10px;">
      <strong>${item.name}</strong> x ${item.quantity} - ${item.price.toFixed(2)} DT
    </li>`
  ).join('');
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'Amaya <order@amaya-boutique.com>',
    to: order.customer.email,
    subject: `Confirmation de commande - ${order.orderNumber}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body {
            font-family: 'Georgia', serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            text-align: center;
            padding: 30px 0;
            border-bottom: 2px solid #D4AF37;
          }
          .header h1 {
            color: #D4AF37;
            font-size: 28px;
            margin: 0;
          }
          .content {
            padding: 30px 0;
          }
          .order-details {
            background: #f9f9f9;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
          }
          .items-list {
            list-style: none;
            padding: 0;
          }
          .total {
            font-size: 20px;
            font-weight: bold;
            color: #D4AF37;
            text-align: right;
            margin-top: 20px;
            padding-top: 20px;
            border-top: 2px solid #ddd;
          }
          .footer {
            text-align: center;
            padding-top: 30px;
            border-top: 1px solid #ddd;
            color: #666;
            font-size: 14px;
          }
          .button {
            display: inline-block;
            padding: 12px 30px;
            background: #D4AF37;
            color: white;
            text-decoration: none;
            border-radius: 5px;
            margin: 20px 0;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>✨ AMAYA ✨</h1>
          <p style="color: #666; font-style: italic;">Bijoux minimalistes et émotionnels</p>
        </div>
        
        <div class="content">
          <h2 style="color: #D4AF37;">Merci pour votre commande !</h2>
          
          <p>Bonjour ${order.customer.firstName},</p>
          
          <p>Nous avons bien reçu votre commande <strong>#${order.orderNumber}</strong>.</p>
          
          <p>Nous vous contacterons très prochainement pour finaliser votre commande et convenir des modalités de livraison.</p>
          
          <div class="order-details">
            <h3 style="margin-top: 0;">Détails de votre commande</h3>
            
            <ul class="items-list">
              ${itemsList}
            </ul>
            
            <p><strong>Sous-total :</strong> ${order.subtotal.toFixed(2)} DT</p>
            <p><strong>Frais de livraison :</strong> ${order.deliveryFee.toFixed(2)} DT</p>
            <p><strong>Mode de livraison :</strong> ${order.deliveryMethod === 'livraison' ? 'Livraison à domicile' : 'Remise en main propre'}</p>
            
            <div class="total">
              TOTAL : ${order.total.toFixed(2)} DT
            </div>
          </div>
          
          ${order.notes ? `<p><strong>Votre message :</strong> ${order.notes}</p>` : ''}
          
          <p style="margin-top: 30px;">
            <strong>Coordonnées de livraison :</strong><br>
            ${order.customer.firstName} ${order.customer.lastName}<br>
            ${order.customer.phone}<br>
            ${order.customer.address?.street || ''}<br>
            ${order.customer.address?.city || ''}, ${order.customer.address?.postalCode || ''}
          </p>
          
          <p style="margin-top: 30px;">
            Pour toute question, n'hésitez pas à nous contacter via WhatsApp ou par email.
          </p>
          
          <p style="font-style: italic; color: #666;">
            "Chaque bijou raconte une histoire. Quelle sera la vôtre ?" ✨
          </p>
        </div>
        
        <div class="footer">
          <p><strong>AMAYA</strong></p>
          <p>Bijoux minimalistes et émotionnels</p>
          <p>
            <a href="https://www.instagram.com/amaya.officiel_/" style="color: #C9AE73;">Instagram</a> | 
            <a href="https://www.facebook.com/share/1AoLqT94tG/?mibextid=wwXIfr" style="color: #C9AE73;">Facebook</a> | 
            <a href="mailto:order@amaya-boutique.com" style="color: #C9AE73;">order@amaya-boutique.com</a>
          </p>
        </div>
      </body>
      </html>
    `
  };
  
  await transporter.sendMail(mailOptions);
};

// Send notification to admin
const sendAdminNotificationEmail = async (order) => {
  const transporter = createTransporter();
  
  const itemsList = order.items.map(item => 
    `${item.name} x ${item.quantity} - ${item.price.toFixed(2)} DT`
  ).join('\n');
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'Amaya <order@amaya-boutique.com>',
    to: process.env.ADMIN_EMAIL || 'order@amaya-boutique.com',
    subject: `Nouvelle commande - ${order.orderNumber}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2>Nouvelle commande reçue !</h2>
        
        <p><strong>Numéro de commande :</strong> ${order.orderNumber}</p>
        <p><strong>Date :</strong> ${new Date(order.createdAt).toLocaleString('fr-FR')}</p>
        
        <h3>Client</h3>
        <p>
          <strong>Nom :</strong> ${order.customer.firstName} ${order.customer.lastName}<br>
          <strong>Email :</strong> ${order.customer.email}<br>
          <strong>Téléphone :</strong> ${order.customer.phone}<br>
          <strong>Adresse :</strong> ${order.customer.address?.street || ''}, ${order.customer.address?.city || ''}
        </p>
        
        <h3>Produits commandés</h3>
        <pre style="background: #f5f5f5; padding: 10px; border-radius: 5px;">${itemsList}</pre>
        
        <p><strong>Mode de livraison :</strong> ${order.deliveryMethod === 'livraison' ? 'Livraison' : 'En main propre'}</p>
        
        ${order.notes ? `<p><strong>Notes :</strong> ${order.notes}</p>` : ''}
        
        <h3>Montant total : ${order.total.toFixed(2)} DT</h3>
        
        <p style="margin-top: 30px;">
          <a href="http://localhost:5000/admin/orders/${order._id}" style="background: #D4AF37; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
            Voir la commande
          </a>
        </p>
      </body>
      </html>
    `
  };
  
  await transporter.sendMail(mailOptions);
};

// Send contact form email
const sendContactEmail = async ({ name, email, phone, message }) => {
  const transporter = createTransporter();
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'Amaya <order@amaya-boutique.com>',
    to: process.env.ADMIN_EMAIL || 'order@amaya-boutique.com',
    replyTo: email,
    subject: `Nouveau message de ${name}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6;">
        <h2>Nouveau message de contact</h2>
        
        <p><strong>Nom :</strong> ${name}</p>
        <p><strong>Email :</strong> ${email}</p>
        ${phone ? `<p><strong>Téléphone :</strong> ${phone}</p>` : ''}
        
        <h3>Message :</h3>
        <div style="background: #f5f5f5; padding: 15px; border-left: 4px solid #D4AF37; margin: 20px 0;">
          ${message}
        </div>
        
        <p style="margin-top: 30px; color: #666;">
          Vous pouvez répondre directement à cet email pour contacter ${name}.
        </p>
      </body>
      </html>
    `
  };
  
  await transporter.sendMail(mailOptions);
};

module.exports = {
  sendOrderConfirmationEmail,
  sendAdminNotificationEmail,
  sendContactEmail
};
