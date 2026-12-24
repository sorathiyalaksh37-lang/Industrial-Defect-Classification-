"""Tests for app/backend/model_manager.py using a synthetic tensor only."""

import pytest
import torch

from app.backend.config import BackendSettings
from app.backend.model_manager import ModelManagerError, PatchCoreModelManager


@pytest.fixture(scope="module")
def manager():
    mgr = PatchCoreModelManager(BackendSettings.from_env({}))
    mgr.load()
    yield mgr
    mgr.close()


def test_model_loads_successfully_on_available_device(manager: PatchCoreModelManager):
    assert manager.is_loaded is True
    dev = manager.get_device()
    expected = "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    assert dev.type == expected


def test_model_is_in_eval_mode(manager: PatchCoreModelManager):
    model = manager.get_model()
    assert model.training is False


def test_all_parameters_are_frozen(manager: PatchCoreModelManager):
    model = manager.get_model()
    params = list(model.parameters())
    assert len(params) > 0
    assert all(p.requires_grad is False for p in params)


def test_model_initialized_only_once_and_reused(manager: PatchCoreModelManager):
    m1 = manager.get_model()
    m2 = manager.load()
    m3 = manager.get_model()
    assert m1 is m2 is m3
    assert manager.load_count == 1


def test_exposes_layer2_and_layer3(manager: PatchCoreModelManager):
    model = manager.get_model()
    assert hasattr(model, "layer2")
    assert hasattr(model, "layer3")


def test_synthetic_feature_extraction_shape_and_finiteness(manager: PatchCoreModelManager):
    x = torch.zeros(1, 3, 384, 384, dtype=torch.float32)
    patches, (h, w) = manager.extract_patch_embeddings(x)
    assert (h, w) == (48, 48)
    assert tuple(patches.shape) == (1, 2304, 1536)
    assert bool(torch.isfinite(patches).all().item()) is True
    assert patches.requires_grad is False


def test_rejects_unsupported_backbone_and_weights():
    bad_bb = PatchCoreModelManager(BackendSettings(backbone="resnet18"))
    with pytest.raises(ModelManagerError, match="Unsupported backbone"):
        bad_bb.load()

    bad_w = PatchCoreModelManager(BackendSettings(pretrained_weights="IMAGENET1K_V2"))
    with pytest.raises(ModelManagerError, match="Unsupported pretrained weights"):
        bad_w.load()
