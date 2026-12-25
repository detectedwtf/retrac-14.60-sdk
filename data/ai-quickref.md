# Retrac 14.60 SDK — AI Quick Reference

Version: `4.26.0-14786821+++Fortnite+Release-14.60` (UE 4.26)

## Global RVAs
| Symbol | RVA |
|---|---|
| `GWorld` | `0x951B9D0` |
| `GObjects` | `0x93E0A40` |
| `GNames` | `0x93C3F00` |
| `ProcessEvent` | `0x376B220` (idx `0x43`) |
| `FName::AppendString` | `0x355E530` |
| `CameraCaseSelector` | `0x92359E4` |

## Non-Reflected Offsets
| Field | Offset |
|---|---|
| `USceneComponent::ComponentToWorld` | `0x1C0` |
| `USkeletalMeshComponent::BoneArray` / `BoneCache` | `0x488` / `0x498` |
| `ULevel::ActorsArray` / `ActorCount` | `0x98` / `0xA0` |
| `UPrimitiveComponent::LastSubmitTime` / `LastRenderTimeOnScreen` | `0x2A8` / `0x2B0` |
| `APlayerCameraManager::CameraCachePrivate.POV` | `0x1AB0` |

## Core Class Offsets (Verified from ClassesInfo.json)
### UWorld
- `PersistentLevel` = `0x30`
- `GameState` = `0x120`
- `Levels` = `0x138`
- `OwningGameInstance` = `0x180`

### UGameInstance
- `LocalPlayers` = `0x38`

### UPlayer
- `PlayerController` = `0x30`

### APlayerController
- `AcknowledgedPawn` = `0x2A0`
- `PlayerCameraManager` = `0x2B8`

### APlayerCameraManager
- `DefaultFOV` = `0x238`
- `CameraCachePrivate` = `0x1AA0`
- `LastFrameCameraCachePrivate` = `0x2090`

### AActor
- `RootComponent` = `0x130`

### APawn
- `PlayerState` = `0x240`

### ACharacter
- `Mesh` = `0x280`
- `CharacterMovement` = `0x288`

### AFortPawn
- `bIsDying` = `0x538` (bit 3, mask 0x8)
- `bIsDBNO` = `0x552` (bit 3, mask 0x8)
- `CurrentWeapon` = `0x5C0`
- `HealthSet` = `0xC30`
- `TotalPlayerDamageDealt` = `0xD04`

### AFortPlayerPawn
- `CharacterPartSkeletalMeshComponents` = `0x1AA0`
- `BaseCosmeticLoadout` = `0x1AE8`
- `CosmeticLoadout` = `0x1D28`

### AFortPlayerState
- `Platform` = `0x3A8`
- `CharacterGender` = `0x4E0`
- `CharacterBodyType` = `0x4E1`
- `CharacterData` = `0x4E8`

### AFortPlayerStateAthena
- `TeamIndex` = `0xE88`
- `KillScore` = `0xE9C`
- `SeasonLevelUIDisplay` = `0xEA0`

### AFortPlayerStateZone
- `SpectatingTarget` = `0xA08`
- `Spectators` = `0xA10`

### AFortGameStateAthena
- `PlayersLeft` = `0x1368`
- `TotalPlayersBots` = `0x1F90`

### AFortPlayerController
- `CurrentResourceType` = `0x13E1`
- `DamageNumbersActor` = `0x14C8`

### AFortWeapon
- `WeaponData` = `0x378`
- `WeaponMesh` = `0x828`
- `AmmoCount` = `0x964`
- `bIsEquippingWeapon` = `0x2B0`
- `bIsReloadingWeapon` = `0x2B1`
- `LastFireTime` = `0x8EC`

### AFortWeaponRanged
- `bUseAthenaRecoil` = `0xF68` (bit 5, mask 0x20)
- `bUseAthenaPerfectADSAim` = `0xF68` (bit 6, mask 0x40)
- `FirstShotAccuracyMinWaitTime` = `0xF6C`
- `bEnableRecoilDelay` = `0xFF4`

### UPrimitiveComponent
- `bRenderCustomDepth` = `0x216` (bit 6, mask 0x40)
- `CustomDepthStencilValue` = `0x21C`

### USkinnedMeshComponent
- `SkeletalMesh` = `0x468`
- `bForceWireframe` = `0x5DE` (bit 5, mask 0x20)
- `bRecentlyRendered` = `0x5DF` (bit 6, mask 0x40)
