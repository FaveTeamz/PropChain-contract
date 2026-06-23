#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token, Address, Env,
};

/// Helper: register contract, create token, return (env, contract_id, token_id, subscriber, merchant)
fn setup() -> (Env, Address, Address, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register_contract(None, SubscriptionContract);
    let admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract_v2(admin.clone()).address();

    let subscriber = Address::generate(&env);
    let merchant = Address::generate(&env);

    // Mint tokens to subscriber
    let token_admin = token::StellarAssetClient::new(&env, &token_id);
    token_admin.mint(&subscriber, &10_000);

    (env, contract_id, token_id, subscriber, merchant)
}

// ---------------------------------------------------------------------------
// Issue #188 – execute_payment fails with PaymentNotDue before next_payment
// ---------------------------------------------------------------------------
#[test]
fn test_execute_payment_before_due_time_returns_error() {
    let (env, contract_id, token_id, subscriber, merchant) = setup();
    let client = SubscriptionContractClient::new(&env, &contract_id);

    // Set ledger timestamp to T=1000
    env.ledger().with_mut(|l| l.timestamp = 1000);

    // Subscribe: next_payment is set to now (T=1000), interval = 3600 s
    client
        .subscribe(&subscriber, &merchant, &token_id, &100, &3600)
        .unwrap();

    // Advance time slightly past T=1000 to trigger the first payment
    env.ledger().with_mut(|l| l.timestamp = 1001);
    client.execute_payment(&subscriber).unwrap();

    // next_payment is now T=1001+3600 = 4601
    // Calling again immediately (T=1001) must fail with PaymentNotDue
    let err = client.try_execute_payment(&subscriber).unwrap_err().unwrap();
    assert_eq!(err, Error::PaymentNotDue);

    // Verify the subscription record is unchanged (next_payment still 4601)
    let sub = client.get_subscription(&subscriber).unwrap();
    assert_eq!(sub.next_payment, 4601);
    assert_eq!(sub.amount, 100);
    assert_eq!(sub.merchant, merchant);
}

#[test]
fn test_execute_payment_succeeds_at_due_time() {
    let (env, contract_id, token_id, subscriber, merchant) = setup();
    let client = SubscriptionContractClient::new(&env, &contract_id);

    env.ledger().with_mut(|l| l.timestamp = 500);
    client
        .subscribe(&subscriber, &merchant, &token_id, &200, &3600)
        .unwrap();

    // Execute at exactly next_payment (T=500) — should succeed
    client.execute_payment(&subscriber).unwrap();

    let sub = client.get_subscription(&subscriber).unwrap();
    assert_eq!(sub.next_payment, 500 + 3600);

    // Confirm token transferred
    let token_client = token::Client::new(&env, &token_id);
    assert_eq!(token_client.balance(&merchant), 200);
}

// ---------------------------------------------------------------------------
// Issue #189 – cancel then re-subscribe replaces the storage record cleanly
// ---------------------------------------------------------------------------
#[test]
fn test_cancel_and_resubscribe_replaces_record() {
    let (env, contract_id, token_id, subscriber, merchant) = setup();
    let client = SubscriptionContractClient::new(&env, &contract_id);

    env.ledger().with_mut(|l| l.timestamp = 0);

    // Initial subscription with amount=50, interval=600
    client
        .subscribe(&subscriber, &merchant, &token_id, &50, &600)
        .unwrap();

    let sub_before = client.get_subscription(&subscriber).unwrap();
    assert_eq!(sub_before.amount, 50);
    assert_eq!(sub_before.interval, 600);

    // Cancel — record must be removed
    client.cancel(&subscriber).unwrap();
    assert!(client.get_subscription(&subscriber).is_none());

    // Re-subscribe with different terms (amount=99, interval=1200)
    env.ledger().with_mut(|l| l.timestamp = 100);
    client
        .subscribe(&subscriber, &merchant, &token_id, &99, &1200)
        .unwrap();

    let sub_after = client.get_subscription(&subscriber).unwrap();
    // New record has the updated values — no stale state from the first subscription
    assert_eq!(sub_after.amount, 99);
    assert_eq!(sub_after.interval, 1200);
    assert_eq!(sub_after.next_payment, 100);
}

#[test]
fn test_cancel_nonexistent_subscription_returns_error() {
    let (env, contract_id, _, subscriber, _) = setup();
    let client = SubscriptionContractClient::new(&env, &contract_id);

    let err = client.try_cancel(&subscriber).unwrap_err().unwrap();
    assert_eq!(err, Error::NotSubscribed);
}

#[test]
fn test_double_subscribe_returns_error() {
    let (env, contract_id, token_id, subscriber, merchant) = setup();
    let client = SubscriptionContractClient::new(&env, &contract_id);

    client
        .subscribe(&subscriber, &merchant, &token_id, &10, &100)
        .unwrap();

    let err = client
        .try_subscribe(&subscriber, &merchant, &token_id, &10, &100)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, Error::AlreadySubscribed);
}
