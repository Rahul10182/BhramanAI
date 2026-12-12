import { Request, Response } from 'express';
import { AgentsService } from '../../services/agents.service.js';
import { ComparisonModel } from '../../database/models/comparison.model.js';

const getUserId = (req: Request): string | null => {
  return (req as any).user?._id?.toString() || (req as any).user?.id?.toString() || null;
};

export const queryWeatherAgent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { destination, start_date, days } = req.body;
    const envelope = await AgentsService.runWeatherAgent({
      destination,
      startDate: start_date,
      days,
    });
    res.status(200).json({ success: true, envelope });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Weather agent failed' });
  }
};

export const queryMapsAgent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { source, destination } = req.body;
    const envelope = await AgentsService.runMapsAgent({ source, destination });
    res.status(200).json({ success: true, envelope });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Maps agent failed' });
  }
};

export const queryEventsAgent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { destination, start_date, end_date, category } = req.body;
    const envelope = await AgentsService.runEventsAgent({
      destination,
      startDate: start_date,
      endDate: end_date,
      category,
    });
    res.status(200).json({ success: true, envelope });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Events agent failed' });
  }
};

export const queryBudgetEstimator = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      source,
      destination,
      distanceKm,
      start_date,
      endDate,
      totalDays,
      travelers,
      travelStyle,
      budget,
      baseCurrency,
    } = req.body;

    let resolvedDays = totalDays;
    if (start_date && endDate) {
      const s = new Date(start_date);
      const e = new Date(endDate);
      if (!isNaN(s.getTime()) && !isNaN(e.getTime())) {
        resolvedDays = Math.max(1, Math.ceil(Math.abs(e.getTime() - s.getTime()) / 86400000) + 1);
      }
    }

    let resolvedDistance = distanceKm;
    let routeSummary = null;
    if (!resolvedDistance) {
      const mapsEnv = await AgentsService.runMapsAgent({ source, destination });
      resolvedDistance = mapsEnv.data.distanceKm;
      routeSummary = mapsEnv.data;
    }

    const envelope = AgentsService.runBudgetEstimatorAndOptimizer({
      source,
      destination,
      distanceKm: resolvedDistance,
      totalDays: resolvedDays,
      travelers,
      travelStyle,
      budget,
      currency: baseCurrency,
    });

    res.status(200).json({ success: true, envelope, routeSummary });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Budget estimator failed' });
  }
};

export const compareDestinations = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const { source, destinations, start_date, endDate, travelers, budget, baseCurrency } = req.body;

    const comparison = await AgentsService.runComparisonMode({
      source,
      destinations,
      startDate: start_date,
      endDate,
      travelers,
      budget,
      currency: baseCurrency,
    });

    if (userId) {
      await ComparisonModel.create({
        userId,
        source: comparison.source,
        destinations: destinations,
        startDate: comparison.startDate,
        endDate: comparison.endDate,
        travelers: comparison.travelers,
        budget: comparison.budget,
        currency: comparison.currency,
        winner: comparison.winner,
        winnerReason: comparison.winnerReason,
        items: comparison.items,
      }).catch((err) => console.warn('Comparison save skipped:', err.message));
    }

    res.status(200).json({ success: true, comparison });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Comparison failed' });
  }
};

export const getComparisonHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const comparisons = await ComparisonModel.find({ userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    res.status(200).json({ success: true, comparisons });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'Failed to load comparison history' });
  }
};
