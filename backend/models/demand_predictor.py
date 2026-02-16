import joblib
import pandas as pd
import numpy as np
import os

class DemandPredictor:
    def __init__(self):
        model_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'trained_model.joblib')
        self.model_data = joblib.load(model_path)
        self.models = self.model_data['models']
        self.feature_columns = self.model_data['feature_columns']
        self.metrics = self.model_data['metrics']

    def predict(self, incident_data):
        """
        Predict resource needs for an incident

        Args:
            incident_data: dict with keys:
                - disaster_type: str (flood, earthquake, fire, cyclone)
                - affected_population: int
                - building_damage_percent: float
                - area_km2: float
                - time_since_incident: float (hours)

        Returns:
            dict with predicted needs and confidence scores
        """
        # Create feature dataframe
        df = pd.DataFrame([{
            'affected_population': incident_data['affected_population'],
            'building_damage_percent': incident_data['building_damage_percent'],
            'area_km2': incident_data['area_km2'],
            'time_since_incident': incident_data.get('time_since_incident', 0)
        }])

        # One-hot encode disaster type
        disaster_type = incident_data['disaster_type']
        for dtype in ['flood', 'earthquake', 'fire', 'cyclone']:
            df[f'type_{dtype}'] = 1 if dtype == disaster_type else 0

        # Reorder columns to match training
        df = df[self.feature_columns]

        # Make predictions
        predictions = {}
        confidences = {}

        for target_name, model in self.models.items():
            pred = model.predict(df)[0]

            # Get tree predictions for confidence estimation
            tree_predictions = np.array([tree.predict(df)[0] for tree in model.estimators_])
            std = np.std(tree_predictions)

            # Convert std to confidence (lower std = higher confidence)
            # Using R² score as base confidence
            base_conf = self.metrics[target_name]['r2']
            confidence = max(0.7, min(0.99, base_conf * (1 - min(std / max(pred, 1), 0.3))))

            # Resource name mapping
            resource_map = {
                'ambulances_needed': 'ambulances',
                'rescue_teams_needed': 'rescue_teams',
                'medical_kits_needed': 'medical_kits'
            }

            resource_name = resource_map[target_name]
            predictions[resource_name] = max(1, int(round(pred)))
            confidences[resource_name] = round(confidence, 2)

        # Get feature importances (from first model as example)
        first_model = list(self.models.values())[0]
        feature_importances = {}
        for i, col in enumerate(self.feature_columns):
            importance = first_model.feature_importances_[i]
            if importance > 0.05:  # Only show important features (>5%)
                feature_importances[col] = round(importance * 100, 1)

        return {
            'predictions': predictions,
            'confidence': confidences,
            'feature_importances': feature_importances,
            'model_metrics': self.metrics
        }

    def get_model_metrics(self):
        """Return model performance metrics"""
        return self.metrics
