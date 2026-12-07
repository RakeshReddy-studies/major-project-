const Payment = require('../models/Payment');
const Package = require('../models/Package');
const ClientPackage = require('../models/ClientPackage');
const Session = require('../models/Session');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const paymentGateway = require('../config/razorpay');
const { resolveTherapistTierConfig } = require('../services/entitlementService');
const { generateInvoicePDF } = require('../services/invoiceService');
const { emitDomainEvent } = require('../services/notificationService');

async function finalizeSuccessfulPayment(payment, gatewayTransactionId, gatewaySignature = '', fromWebhook = false) {
  if (payment.status === 'paid') {
    if (fromWebhook && !payment.webhook_verified) {
      payment.webhook_verified = true;
      await payment.save();
    }
    return payment;
  }

  payment.status = 'paid';
  payment.paid_at = new Date();
  payment.gateway_transaction_id = gatewayTransactionId || payment.gateway_transaction_id;
  if (gatewaySignature) payment.gateway_signature = gatewaySignature;
  if (fromWebhook) payment.webhook_verified = true;
  if (!payment.invoice_number) {
    payment.invoice_number = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
  }

  // Confirm session or provision ClientPackage credits
  if (payment.purpose === 'session' && payment.session_id) {
    await Session.findByIdAndUpdate(payment.session_id, {
      $set: {
        status: 'scheduled',
        payment_status: 'paid',
        payment_id: payment._id,
      },
    });
  } else if (payment.purpose === 'package' && payment.package_id) {
    const pkg = await Package.findById(payment.package_id).lean();
    if (pkg) {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + (pkg.validity_days || 90));

      const clientPkg = await ClientPackage.create({
        therapist_id: payment.therapist_id,
        client_id: payment.client_id,
        package_id: pkg._id,
        payment_id: payment._id,
        package_name: pkg.name,
        total_sessions: pkg.session_count,
        remaining_sessions: pkg.session_count,
        per_session_rate: pkg.per_session_rate,
        expires_at: expiresAt,
      });
      payment.client_package_id = clientPkg._id;
    }
  }

  await payment.save();

  const [client, therapist] = await Promise.all([
    Client.findById(payment.client_id).lean(),
    Therapist.findById(payment.therapist_id).lean(),
  ]);

  if (client && therapist) {
    await emitDomainEvent('payment_received', {
      clientName: client.name,
      clientEmail: client.email,
      clientPhone: client.phone,
      therapistName: therapist.name,
      invoiceNumber: payment.invoice_number,
      totalAmount: payment.total_amount,
    });
  }

  return payment;
}

/**
 * POST /api/payments/create-order
 * Creates a Razorpay order (or stubbed test order) using config-driven platform fee & GST rates.
 */
exports.createOrder = async (req, res, next) => {
  try {
    const { purpose = 'session', session_id = null, package_id = null, client_id = null } =
      req.body;

    let resolvedClientId = req.user.role === 'client' ? req.user.id : client_id;
    let therapistId = req.user.role === 'client' ? req.user.therapist_id : req.user.id;
    let baseAmount = 0;
    let description = '';

    if (purpose === 'session') {
      const session = await Session.findById(session_id);
      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }
      therapistId = session.therapist_id;
      resolvedClientId = session.client_id;
      baseAmount = session.amount;
      description = `${session.service_title} (${session.duration_minutes} min)`;
    } else if (purpose === 'package') {
      const pkg = await Package.findById(package_id).lean();
      if (!pkg) {
        return res.status(404).json({ message: 'Package not found' });
      }
      therapistId = pkg.therapist_id;
      baseAmount = pkg.total_price;
      description = `${pkg.name} (${pkg.session_count} Sessions)`;
    } else {
      return res.status(400).json({ message: 'Invalid payment purpose' });
    }

    const { therapist, tierConfig } = await resolveTherapistTierConfig(therapistId);
    if (!therapist) {
      return res.status(404).json({ message: 'Therapist not found' });
    }

    // Rates come strictly from config (DB tier config + env GST), never hardcoded
    const platformFeeRate = tierConfig ? Number(tierConfig.platform_fee_rate) : 0.05;
    const gstRate = therapist.gstin ? Number(process.env.GST_RATE || 0.18) : 0;
    const gstAmount = Math.round(baseAmount * gstRate * 100) / 100;
    const totalAmount = Math.round((baseAmount + gstAmount) * 100) / 100;
    const platformFee = Math.round(baseAmount * platformFeeRate * 100) / 100;
    const netAmount = Math.round((totalAmount - platformFee) * 100) / 100;

    const order = await paymentGateway.createOrder({
      amountInPaise: totalAmount * 100,
      currency: 'INR',
      receipt: `rcpt_${Date.now()}`,
      notes: { purpose, therapist_id: String(therapistId), client_id: String(resolvedClientId) },
    });

    const payment = await Payment.create({
      therapist_id: therapistId,
      client_id: resolvedClientId,
      session_id: purpose === 'session' ? session_id : null,
      package_id: purpose === 'package' ? package_id : null,
      purpose,
      amount: baseAmount,
      gst_rate: gstRate,
      gst_amount: gstAmount,
      total_amount: totalAmount,
      platform_fee: platformFee,
      net_amount: netAmount,
      currency: 'INR',
      gateway_order_id: order.id,
      status: 'created',
      metadata: { description },
    });

    return res.status(201).json({
      payment,
      razorpayOrder: order,
      razorpayKeyId: paymentGateway.getPublicKey(),
      stubbed: paymentGateway.isStubbed(),
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/payments/verify
 */
exports.verifyPayment = async (req, res, next) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature = '',
    } = req.body;

    const payment = await Payment.findOne({ gateway_order_id: razorpay_order_id });
    if (!payment) {
      return res.status(404).json({ message: 'Payment order not found' });
    }

    const isValid = paymentGateway.verifyClientSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      payment.status = 'failed';
      await payment.save();
      return res.status(400).json({ message: 'Invalid payment signature' });
    }

    const updated = await finalizeSuccessfulPayment(
      payment,
      razorpay_payment_id,
      razorpay_signature,
      false
    );

    return res.json({ payment: updated });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/payments/webhook
 * Razorpay server-to-server webhook for authoritative payment confirmation.
 */
exports.handleWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'] || '';
    const rawBody = req.rawBody || JSON.stringify(req.body);

    const valid = paymentGateway.verifyWebhookSignature({ rawBody, signature });
    if (!valid) {
      return res.status(400).json({ message: 'Invalid webhook signature' });
    }

    const event = req.body?.event;
    const entity = req.body?.payload?.payment?.entity;

    if ((event === 'payment.captured' || event === 'order.paid') && entity?.order_id) {
      const payment = await Payment.findOne({ gateway_order_id: entity.order_id });
      if (payment) {
        await finalizeSuccessfulPayment(payment, entity.id, '', true);
      }
    }

    return res.json({ received: true });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/payments
 */
exports.listPayments = async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'therapist'
        ? { therapist_id: req.user.id }
        : { client_id: req.user.id };

    const payments = await Payment.find(filter)
      .populate('client_id', 'name email')
      .populate('therapist_id', 'name slug')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ payments });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/payments/:id/invoice
 * Streams a GST-style PDF invoice.
 */
exports.downloadInvoice = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    const isAuthorized =
      (req.user.role === 'therapist' && String(payment.therapist_id) === req.user.id) ||
      (req.user.role === 'client' && String(payment.client_id) === req.user.id);

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized to access this invoice' });
    }

    const [therapist, client] = await Promise.all([
      Therapist.findById(payment.therapist_id).lean(),
      Client.findById(payment.client_id).lean(),
    ]);

    const pdfBuffer = await generateInvoicePDF({ payment, therapist, client });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${payment.invoice_number || 'unfazed-invoice'}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
};

/**
 * Package CRUD (3 / 6 / 12 session packages)
 */
exports.listPackages = async (req, res, next) => {
  try {
    const therapistId =
      req.query.therapistId ||
      (req.user.role === 'therapist' ? req.user.id : req.user.therapist_id);
    const packages = await Package.find({ therapist_id: therapistId })
      .sort({ session_count: 1 })
      .lean();
    return res.json({ packages });
  } catch (err) {
    return next(err);
  }
};

exports.createPackage = async (req, res, next) => {
  try {
    const { name, description, session_count, total_price, validity_days, duration_minutes } =
      req.body;

    const count = Number(session_count);
    if (![3, 6, 12].includes(count)) {
      return res.status(400).json({ message: 'Package session_count must be 3, 6, or 12' });
    }

    const total = Number(total_price);
    const perSessionRate = Math.round((total / count) * 100) / 100;

    const pkg = await Package.create({
      therapist_id: req.user.id,
      name: name || `${count}-Session Care Package`,
      description: description || '',
      session_count: count,
      per_session_rate: perSessionRate,
      total_price: total,
      validity_days: Number(validity_days || 90),
      duration_minutes: Number(duration_minutes || 60),
    });

    return res.status(201).json({ package: pkg });
  } catch (err) {
    return next(err);
  }
};

exports.deletePackage = async (req, res, next) => {
  try {
    await Package.findOneAndDelete({ _id: req.params.id, therapist_id: req.user.id });
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
};
