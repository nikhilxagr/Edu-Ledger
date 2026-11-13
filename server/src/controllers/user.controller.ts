import { Request, Response, NextFunction } from 'express';
import * as userService from '../services/user.service.js';
import {
  listUsersQuerySchema,
  userIdParamSchema,
  updateUserStatusSchema,
  provisionUserSchema,
  resetUserPasswordSchema,
} from '../validators/user.validators.js';

export const listUsers = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedQuery = listUsersQuerySchema.parse(req.query);
    const result = await userService.listUsers(validatedQuery);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getUserById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { userId } = userIdParamSchema.parse(req.params);
    const result = await userService.getUserById(userId);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const updateUserStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { userId } = userIdParamSchema.parse(req.params);
    const input = updateUserStatusSchema.parse(req.body);

    const updatedUser = await userService.updateUserStatus(
      userId,
      input,
      req.user!,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      data: updatedUser,
      message: `Account status updated to '${input.status}' successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const revokeUserSessions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { userId } = userIdParamSchema.parse(req.params);

    const result = await userService.revokeUserSessions(
      userId,
      req.user!,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      data: result,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

export const provisionAccount = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const input = provisionUserSchema.parse(req.body);
    const created = await userService.provisionAccount(
      input,
      req.user!,
      req.ip,
      req.get('user-agent')
    );
    res.status(201).json({
      success: true,
      data: created,
      message: `Account provisioned for ${input.email}.`,
    });
  } catch (error) {
    next(error);
  }
};

export const resetUserPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { userId } = userIdParamSchema.parse(req.params);
    const input = resetUserPasswordSchema.parse(req.body);
    const updated = await userService.resetUserPassword(
      userId,
      input,
      req.user!,
      req.ip,
      req.get('user-agent')
    );
    res.status(200).json({
      success: true,
      data: updated,
      message: 'Password reset and active sessions revoked.',
    });
  } catch (error) {
    next(error);
  }
};
