import { Request, Response, NextFunction } from 'express';
import * as hostelFeeService from '../services/hostelFee.service.js';
import { broadcastDomainEvent } from '../socket.js';

export const listHostelFees = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { year, status } = req.query;
    const records = await hostelFeeService.getHostelFees({
      year: typeof year === 'string' ? year : undefined,
      status: typeof status === 'string' ? status : undefined,
    });

    res.status(200).json({
      success: true,
      data: {
        records,
        count: records.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getHostelFee = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const record = await hostelFeeService.getHostelFeeById(String(req.params.id));
    res.status(200).json({
      success: true,
      data: { record },
    });
  } catch (error) {
    next(error);
  }
};

export const createHostelFee = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const record = await hostelFeeService.createHostelFee(req.body, req.user!);
    broadcastDomainEvent('hostel-fees:updated', {
      billingPeriod: record.billingPeriod,
      type: 'create',
    });
    res.status(201).json({
      success: true,
      data: { record },
      message: `Hostel fee record for ${record.billingPeriod} created successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateHostelFee = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const record = await hostelFeeService.updateHostelFee(
      String(req.params.id),
      req.body,
      req.user!
    );
    broadcastDomainEvent('hostel-fees:updated', {
      billingPeriod: record.billingPeriod,
      type: 'update',
    });
    res.status(200).json({
      success: true,
      data: { record },
      message: `Hostel fee record for ${record.billingPeriod} updated successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteHostelFee = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await hostelFeeService.deleteHostelFee(String(req.params.id), req.user!);
    broadcastDomainEvent('hostel-fees:updated', { type: 'delete' });
    res.status(200).json({
      success: true,
      data: null,
      message: 'Hostel fee record deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};
