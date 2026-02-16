import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score
import joblib
import json
import os

def generate_training_data(n_samples=500):
    """Generate synthetic disaster scenarios for training"""
    np.random.seed(42)

    disaster_types = ['flood', 'earthquake', 'fire', 'cyclone']
    data = []

    for _ in range(n_samples):
        disaster_type = np.random.choice(disaster_types)

        # Generate realistic parameters based on disaster type
        if disaster_type == 'flood':
            affected_pop = np.random.randint(5000, 50000)
            damage_pct = np.random.uniform(30, 70)
            area = np.random.uniform(4, 12)
        elif disaster_type == 'earthquake':
            affected_pop = np.random.randint(2000, 30000)
            damage_pct = np.random.uniform(20, 90)
            area = np.random.uniform(2, 8)
        elif disaster_type == 'fire':
            affected_pop = np.random.randint(500, 5000)
            damage_pct = np.random.uniform(40, 100)
            area = np.random.uniform(0.2, 2)
        else:  # cyclone
            affected_pop = np.random.randint(10000, 100000)
            damage_pct = np.random.uniform(60, 95)
            area = np.random.uniform(8, 18)

        time_since = np.random.uniform(0, 6)  # hours

        # Calculate resource needs based on severity
        severity_multiplier = (affected_pop / 10000) * (damage_pct / 100) * (area / 5)

        ambulances = max(1, int(severity_multiplier * 2 + np.random.normal(0, 1)))
        rescue_teams = max(1, int(severity_multiplier * 0.5 + np.random.normal(0, 0.3)))
        medical_kits = max(10, int(affected_pop * 0.02 + np.random.normal(0, 5)))

        # Add some noise for realism
        ambulances = max(1, ambulances + int(np.random.normal(0, 2)))
        rescue_teams = max(1, rescue_teams + int(np.random.normal(0, 1)))
        medical_kits = max(10, medical_kits + int(np.random.normal(0, 10)))

        data.append({
            'disaster_type': disaster_type,
            'affected_population': affected_pop,
            'building_damage_percent': damage_pct,
            'area_km2': area,
            'time_since_incident': time_since,
            'ambulances_needed': ambulances,
            'rescue_teams_needed': rescue_teams,
            'medical_kits_needed': medical_kits
        })

    return pd.DataFrame(data)

def train_model():
    """Train Random Forest models for resource prediction"""
    print("Generating training data...")
    df = generate_training_data(500)

    # One-hot encode disaster type
    df_encoded = pd.get_dummies(df, columns=['disaster_type'], prefix='type')

    # Features
    feature_cols = [col for col in df_encoded.columns if col.startswith('type_') or col in [
        'affected_population', 'building_damage_percent', 'area_km2', 'time_since_incident'
    ]]
    X = df_encoded[feature_cols]

    # Train separate models for each resource type
    models = {}
    metrics = {}

    for target in ['ambulances_needed', 'rescue_teams_needed', 'medical_kits_needed']:
        print(f"\nTraining model for {target}...")
        y = df_encoded[target]

        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

        # Train Random Forest
        rf = RandomForestRegressor(
            n_estimators=100,
            max_depth=15,
            min_samples_split=5,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1
        )
        rf.fit(X_train, y_train)

        # Evaluate
        y_pred = rf.predict(X_test)
        mae = mean_absolute_error(y_test, y_pred)
        r2 = r2_score(y_test, y_pred)

        print(f"  MAE: {mae:.2f}")
        print(f"  R² Score: {r2:.3f}")

        models[target] = rf
        metrics[target] = {'mae': float(mae), 'r2': float(r2)}

    # Save models and metadata
    model_data = {
        'models': models,
        'feature_columns': feature_cols,
        'metrics': metrics
    }

    output_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'trained_model.joblib')
    joblib.dump(model_data, output_path)
    print(f"\n✅ Models saved to {output_path}")

    # Save metrics to JSON for dashboard display
    metrics_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'model_metrics.json')
    with open(metrics_path, 'w') as f:
        json.dump(metrics, f, indent=2)
    print(f"✅ Metrics saved to {metrics_path}")

    return model_data

if __name__ == "__main__":
    train_model()
