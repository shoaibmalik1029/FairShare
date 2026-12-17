const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { Household, User, Expense, Settlement, ActivityLog } = require('../models');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/response');
const { logActivity } = require('../utils/activityLogger');
const { createNotification } = require('../utils/notificationHelper');

const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a unique 6-character uppercase alphanumeric invite code.
 */
async function generateUniqueInviteCode() {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += INVITE_CHARS[crypto.randomInt(0, INVITE_CHARS.length)];
    }
    const exists = await Household.exists({ inviteCode: code });
    if (!exists) return code;
  }
  throw new AppError('Could not generate a unique invite code. Try again.', 500);
}

/**
 * Formats populated members into clean objects without leaking passwordHash.
 */
function formatMembers(members) {
  return members.map((m) => ({
    userId: m.userId?._id || m.userId,
    name: m.userId?.name || 'Unknown',
    email: m.userId?.email || '',
    isGuest: Boolean(m.userId?.isGuest),
    role: m.role,
    joinedAt: m.joinedAt,
  }));
}

/**
 * POST /api/households
 */
async function createHousehold(req, res, next) {
  try {
    const { name, autoApprove = false } = req.body;
    const inviteCode = await generateUniqueInviteCode();

    const household = await Household.create({
      name: name.trim(),
      inviteCode,
      autoApprove: Boolean(autoApprove),
      adminId: req.user._id,
      members: [
        {
          userId: req.user._id,
          role: 'admin',
          joinedAt: new Date(),
        },
      ],
    });

    await logActivity({
      householdId: household._id,
      userId: req.user._id,
      action: 'HOUSEHOLD_CREATED',
      refType: 'Household',
      refId: household._id,
      message: `${req.user.name} created household "${household.name}"`,
    });

    await household.populate('members.userId', 'name email');

    return sendSuccess(
      res,
      'Household created successfully',
      {
        household: {
          ...household.toObject(),
          members: formatMembers(household.members),
        },
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households
 * Lists all households the current user is a member of.
 */
async function getMyHouseholds(req, res, next) {
  try {
    const households = await Household.find({ 'members.userId': req.user._id })
      .populate('members.userId', 'name email isGuest')
      .sort({ createdAt: -1 });

    const formatted = households.map((h) => ({
      ...h.toObject(),
      members: formatMembers(h.members),
    }));

    return sendSuccess(res, 'Households fetched', { households: formatted });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id
 */
async function getHouseholdById(req, res, next) {
  try {
    await req.household.populate('members.userId', 'name email isGuest');
    const obj = req.household.toObject();

    return sendSuccess(res, 'Household details fetched', {
      household: {
        ...obj,
        members: formatMembers(req.household.members),
        myRole: req.memberRole,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/join
 * Body: { inviteCode }
 */
async function joinHousehold(req, res, next) {
  try {
    const code = String(req.body.inviteCode || '').trim().toUpperCase();
    const household = await Household.findOne({ inviteCode: code });

    if (!household) {
      return next(new AppError('No household found with that invite code.', 404));
    }

    const alreadyMember = household.members.some((m) =>
      m.userId.equals(req.user._id)
    );
    if (alreadyMember) {
      return next(new AppError('You are already a member of this household.', 409));
    }

    const hasPendingRequest = household.joinRequests.some(
      (r) => r.userId.equals(req.user._id) && r.status === 'pending'
    );
    if (hasPendingRequest) {
      return next(
        new AppError('You already have a pending join request for this household.', 409)
      );
    }

    if (household.autoApprove) {
      household.members.push({
        userId: req.user._id,
        role: 'member',
        joinedAt: new Date(),
      });
      await household.save();

      await logActivity({
        householdId: household._id,
        userId: req.user._id,
        action: 'MEMBER_JOINED',
        refType: 'Member',
        refId: req.user._id,
        message: `${req.user.name} joined ${household.name}`,
      });

      return sendSuccess(res, 'Joined household immediately', {
        status: 'joined',
        householdId: household._id,
        householdName: household.name,
      });
    }

    household.joinRequests.push({
      userId: req.user._id,
      status: 'pending',
      requestedAt: new Date(),
    });
    await household.save();

    const createdRequest =
      household.joinRequests[household.joinRequests.length - 1];

    await logActivity({
      householdId: household._id,
      userId: req.user._id,
      action: 'JOIN_REQUEST_CREATED',
      refType: 'JoinRequest',
      refId: createdRequest._id,
      message: `${req.user.name} requested to join ${household.name}`,
    });

    await createNotification({
      userId: household.adminId,
      householdId: household._id,
      type: 'join_request',
      title: 'New join request',
      message: `${req.user.name} requested to join ${household.name}.`,
      refType: 'JoinRequest',
      refId: createdRequest._id,
    });

    return sendSuccess(
      res,
      'Join request submitted for admin approval',
      {
        status: 'pending',
        requestId: createdRequest._id,
        householdId: household._id,
        householdName: household.name,
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/households/:id/requests (admin only)
 */
async function getJoinRequests(req, res, next) {
  try {
    await req.household.populate('joinRequests.userId', 'name email');
    const requests = req.household.joinRequests.map((r) => ({
      _id: r._id,
      userId: r.userId?._id || r.userId,
      name: r.userId?.name || 'Unknown',
      email: r.userId?.email || '',
      status: r.status,
      requestedAt: r.requestedAt,
    }));

    return sendSuccess(res, 'Join requests fetched', { requests });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/households/:id/requests/:requestId (admin only)
 */
async function handleJoinRequest(req, res, next) {
  try {
    const { requestId } = req.params;
    const { status } = req.body; // 'approved' | 'rejected'

    const joinReq = req.household.joinRequests.id(requestId);
    if (!joinReq) {
      return next(new AppError('Join request not found.', 404));
    }
    if (joinReq.status !== 'pending') {
      return next(
        new AppError(`Join request has already been ${joinReq.status}.`, 400)
      );
    }

    joinReq.status = status;

    if (status === 'approved') {
      const alreadyMember = req.household.members.some((m) =>
        m.userId.equals(joinReq.userId)
      );
      if (!alreadyMember) {
        req.household.members.push({
          userId: joinReq.userId,
          role: 'member',
          joinedAt: new Date(),
        });
      }
    }

    await req.household.save();
    await req.household.populate('joinRequests.userId', 'name email');
    const updatedReq = req.household.joinRequests.id(requestId);
    const targetName = updatedReq.userId?.name || 'User';

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action:
        status === 'approved' ? 'JOIN_REQUEST_APPROVED' : 'JOIN_REQUEST_REJECTED',
      refType: 'JoinRequest',
      refId: updatedReq._id,
      message: `${req.user.name} ${status} ${targetName}'s join request`,
    });

    await createNotification({
      userId: updatedReq.userId?._id || updatedReq.userId,
      householdId: req.household._id,
      type: status === 'approved' ? 'join_approved' : 'join_rejected',
      title:
        status === 'approved' ? 'Join request approved' : 'Join request rejected',
      message:
        status === 'approved'
          ? `Your request to join ${req.household.name} was approved!`
          : `Your request to join ${req.household.name} was rejected.`,
      refType: 'JoinRequest',
      refId: updatedReq._id,
    });

    return sendSuccess(res, `Join request ${status}`, {
      request: {
        _id: updatedReq._id,
        userId: updatedReq.userId?._id || updatedReq.userId,
        name: targetName,
        email: updatedReq.userId?.email || '',
        status: updatedReq.status,
        requestedAt: updatedReq.requestedAt,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/:id/regenerate-code (admin only)
 */
async function regenerateInviteCode(req, res, next) {
  try {
    const newCode = await generateUniqueInviteCode();
    req.household.inviteCode = newCode;
    await req.household.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'INVITE_CODE_REGENERATED',
      refType: 'Household',
      refId: req.household._id,
      message: `${req.user.name} regenerated the household invite code`,
    });

    return sendSuccess(res, 'Invite code regenerated', {
      inviteCode: newCode,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/households/:id/settings (admin only)
 */
async function updateSettings(req, res, next) {
  try {
    const { name, autoApprove } = req.body;
    if (name !== undefined) {
      req.household.name = String(name).trim();
    }
    if (autoApprove !== undefined) {
      req.household.autoApprove = Boolean(autoApprove);
    }

    await req.household.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'HOUSEHOLD_SETTINGS_UPDATED',
      refType: 'Household',
      refId: req.household._id,
      message: `${req.user.name} updated household settings`,
    });

    return sendSuccess(res, 'Household settings updated', {
      household: req.household,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/households/:id/members/:userId (admin only)
 */
async function removeMember(req, res, next) {
  try {
    const { userId } = req.params;

    if (req.user._id.equals(userId)) {
      return next(
        new AppError('Household admin cannot remove themselves.', 400)
      );
    }

    const memberIndex = req.household.members.findIndex((m) =>
      m.userId.equals(userId)
    );
    if (memberIndex === -1) {
      return next(new AppError('User is not a member of this household.', 404));
    }

    await req.household.populate('members.userId', 'name email');
    const removedName =
      req.household.members[memberIndex].userId?.name || 'Member';

    req.household.members.splice(memberIndex, 1);
    await req.household.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'MEMBER_REMOVED',
      refType: 'Member',
      refId: userId,
      message: `${req.user.name} removed ${removedName} from ${req.household.name}`,
    });

    return sendSuccess(res, 'Member removed from household', {
      removedUserId: userId,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/households/:id (admin only)
 */
async function deleteHousehold(req, res, next) {
  try {
    const householdId = req.household._id;
    await Promise.all([
      Expense.deleteMany({ householdId }),
      Settlement.deleteMany({ householdId }),
      ActivityLog.deleteMany({ householdId }),
      Household.deleteOne({ _id: householdId }),
    ]);

    return sendSuccess(res, 'Household and all related records deleted', {
      deletedHouseholdId: householdId,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/households/:id/members/guest (admin only)
 * Creates a placeholder guest User and adds them to the household.
 */
async function addGuestMember(req, res, next) {
  try {
    const { name } = req.body;
    const hex = crypto.randomBytes(6).toString('hex');
    const guestEmail = `guest-${hex}@guest.fairshare.local`;
    const randomHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);

    const guestUser = await User.create({
      name: String(name).trim(),
      email: guestEmail,
      passwordHash: randomHash,
      isGuest: true,
    });

    req.household.members.push({
      userId: guestUser._id,
      role: 'member',
      joinedAt: new Date(),
    });
    await req.household.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'GUEST_MEMBER_ADDED',
      refType: 'Member',
      refId: guestUser._id,
      message: `${req.user.name} added guest roommate ${guestUser.name}`,
    });

    return sendSuccess(
      res,
      'Guest member added',
      {
        member: {
          userId: guestUser._id,
          name: guestUser.name,
          email: guestUser.email,
          isGuest: true,
          role: 'member',
        },
      },
      201
    );
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/households/:id/categories (admin only)
 * Updates custom categories for the household.
 */
async function updateCustomCategories(req, res, next) {
  try {
    const { customCategories } = req.body;
    const seen = new Set();
    const cleaned = [];

    for (const item of customCategories || []) {
      const name = String(item.name || '').trim();
      if (!name || name.length > 50) {
        return next(
          new AppError('Category name must be between 1 and 50 characters.', 400)
        );
      }
      const lower = name.toLowerCase();
      if (seen.has(lower)) {
        return next(new AppError(`Duplicate category: ${name}`, 400));
      }
      seen.add(lower);
      cleaned.push({
        name,
        color: /^#[0-9A-Fa-f]{6}$/.test(String(item.color || ''))
          ? item.color
          : '#087F75',
      });
    }

    req.household.customCategories = cleaned;
    await req.household.save();

    await logActivity({
      householdId: req.household._id,
      userId: req.user._id,
      action: 'CUSTOM_CATEGORIES_UPDATED',
      refType: 'Household',
      refId: req.household._id,
      message: `${req.user.name} updated custom expense categories`,
    });

    return sendSuccess(res, 'Custom categories updated', {
      customCategories: req.household.customCategories,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createHousehold,
  getMyHouseholds,
  getHouseholdById,
  joinHousehold,
  getJoinRequests,
  handleJoinRequest,
  regenerateInviteCode,
  updateSettings,
  removeMember,
  deleteHousehold,
  addGuestMember,
  updateCustomCategories,
};
