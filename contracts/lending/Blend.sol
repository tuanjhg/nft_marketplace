// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "../lib/CurrencyTransfer.sol";

/**
 * @title Blend
 * @dev Perpetual lending protocol inspired by Blur's Blend
 * - No fixed expiry (perpetual loans)
 * - Dutch auction for refinancing (10-minute duration)
 * - No oracles - rates determined by market
 */
contract Blend is ReentrancyGuard, Ownable, EIP712, IERC721Receiver {
    using ECDSA for bytes32;

    // ============ Enums ============

    enum LoanState {
        Active,      // Loan is active, interest accruing
        Auction,     // Refinance auction in progress
        Repaid,      // Loan has been repaid
        Defaulted    // Collateral seized by lender
    }

    // ============ Structs ============

    struct Loan {
        uint256 loanId;
        address borrower;
        address lender;
        address nftContract;
        uint256 tokenId;
        address currency;
        uint256 principal;
        uint256 interestRateBps;    // Annual interest rate in basis points
        uint256 startTime;
        uint256 auctionStartTime;   // 0 if not in auction
        LoanState state;
    }

    struct LoanOffer {
        address lender;
        address nftContract;        // Specific collection or address(0) for any
        uint256 tokenId;            // Specific token or 0 for any in collection
        address currency;
        uint256 principal;
        uint256 maxInterestRateBps;
        uint256 expirationTime;
        uint256 nonce;
    }

    // EIP-712 typed data
    bytes32 public constant LOAN_OFFER_TYPEHASH = keccak256(
        "LoanOffer(address lender,address nftContract,uint256 tokenId,address currency,uint256 principal,uint256 maxInterestRateBps,uint256 expirationTime,uint256 nonce)"
    );

    // ============ Constants ============

    /// @dev Auction duration: 10 minutes
    uint256 public constant AUCTION_DURATION = 10 minutes;
    
    /// @dev Maximum APR during auction (1000% = 100000 bps)
    uint256 public constant MAX_AUCTION_APR = 100000;
    
    /// @dev Seconds per year for interest calculation
    uint256 public constant SECONDS_PER_YEAR = 365 days;

    // ============ State ============

    uint256 private _nextLoanId;
    
    /// @dev loanId => Loan
    mapping(uint256 => Loan) public loans;
    
    /// @dev nftContract => tokenId => loanId (for quick lookup)
    mapping(address => mapping(uint256 => uint256)) public nftToLoan;
    
    /// @dev lender => nonce (for signature validation)
    mapping(address => uint256) public nonces;
    
    /// @dev Approved currencies for lending
    mapping(address => bool) public approvedCurrencies;
    
    /// @dev Protocol fee in basis points
    uint256 public protocolFeeBps;
    
    /// @dev Protocol fee recipient
    address public feeRecipient;

    // ============ Events ============

    event LoanOriginated(
        uint256 indexed loanId,
        address indexed borrower,
        address indexed lender,
        address nftContract,
        uint256 tokenId,
        address currency,
        uint256 principal,
        uint256 interestRateBps
    );

    event LoanRepaid(
        uint256 indexed loanId,
        address indexed borrower,
        uint256 principal,
        uint256 interest,
        uint256 totalRepaid
    );

    event RefinanceAuctionStarted(
        uint256 indexed loanId,
        address indexed lender,
        uint256 auctionStartTime
    );

    event LoanRefinanced(
        uint256 indexed loanId,
        address indexed oldLender,
        address indexed newLender,
        uint256 newInterestRateBps
    );

    event CollateralSeized(
        uint256 indexed loanId,
        address indexed lender,
        address nftContract,
        uint256 tokenId
    );

    event CurrencyApprovalUpdated(address indexed currency, bool approved);

    // ============ Constructor ============

    constructor(
        address _feeRecipient,
        uint256 _protocolFeeBps
    ) Ownable(msg.sender) EIP712("Blend", "1") {
        feeRecipient = _feeRecipient;
        protocolFeeBps = _protocolFeeBps;
    }

    // ============ Core Functions ============

    /**
     * @dev Originate a loan using a signed offer
     * Borrower provides NFT as collateral, receives principal
     */
    function originateLoan(
        LoanOffer calldata offer,
        bytes calldata signature,
        uint256 tokenId
    ) external nonReentrant returns (uint256 loanId) {
        // Validate offer
        require(approvedCurrencies[offer.currency], "Currency not approved");
        require(block.timestamp < offer.expirationTime, "Offer expired");
        require(offer.principal > 0, "Principal must be > 0");
        
        // Use specific tokenId if offer specifies, otherwise use provided
        uint256 actualTokenId = offer.tokenId > 0 ? offer.tokenId : tokenId;
        require(actualTokenId > 0 || offer.tokenId == 0, "Invalid tokenId");

        // Verify signature
        bytes32 structHash = keccak256(abi.encode(
            LOAN_OFFER_TYPEHASH,
            offer.lender,
            offer.nftContract,
            offer.tokenId,
            offer.currency,
            offer.principal,
            offer.maxInterestRateBps,
            offer.expirationTime,
            offer.nonce
        ));
        bytes32 digest = _hashTypedDataV4(structHash);
        address signer = ECDSA.recover(digest, signature);
        require(signer == offer.lender, "Invalid signature");
        require(nonces[offer.lender] == offer.nonce, "Invalid nonce");

        // Increment nonce
        nonces[offer.lender]++;

        // Verify borrower owns the NFT
        IERC721 nft = IERC721(offer.nftContract);
        require(nft.ownerOf(actualTokenId) == msg.sender, "Not NFT owner");

        // Check no existing loan on this NFT
        require(nftToLoan[offer.nftContract][actualTokenId] == 0, "NFT already collateralized");

        // Escrow NFT
        nft.transferFrom(msg.sender, address(this), actualTokenId);

        // Create loan
        loanId = ++_nextLoanId; // Start from 1 so 0 means no loan
        
        loans[loanId] = Loan({
            loanId: loanId,
            borrower: msg.sender,
            lender: offer.lender,
            nftContract: offer.nftContract,
            tokenId: actualTokenId,
            currency: offer.currency,
            principal: offer.principal,
            interestRateBps: offer.maxInterestRateBps,
            startTime: block.timestamp,
            auctionStartTime: 0,
            state: LoanState.Active
        });

        nftToLoan[offer.nftContract][actualTokenId] = loanId;

        // Transfer principal from lender to borrower
        CurrencyTransfer.transferERC20(
            offer.currency,
            offer.lender,
            msg.sender,
            offer.principal
        );

        emit LoanOriginated(
            loanId,
            msg.sender,
            offer.lender,
            offer.nftContract,
            actualTokenId,
            offer.currency,
            offer.principal,
            offer.maxInterestRateBps
        );
    }

    /**
     * @dev Repay a loan - borrower pays principal + interest, gets NFT back
     */
    function repayLoan(uint256 loanId) external nonReentrant {
        Loan storage loan = loans[loanId];
        require(loan.state == LoanState.Active || loan.state == LoanState.Auction, "Loan not active");
        require(loan.borrower == msg.sender, "Not borrower");

        // Calculate total owed
        (uint256 principal, uint256 interest) = calculateOwed(loanId);
        uint256 totalOwed = principal + interest;

        // Calculate protocol fee
        uint256 protocolFee = (interest * protocolFeeBps) / 10000;
        uint256 lenderProceeds = totalOwed - protocolFee;

        // Update state
        loan.state = LoanState.Repaid;
        delete nftToLoan[loan.nftContract][loan.tokenId];

        // Transfer payment from borrower
        CurrencyTransfer.transferERC20(
            loan.currency,
            msg.sender,
            loan.lender,
            lenderProceeds
        );

        if (protocolFee > 0) {
            CurrencyTransfer.transferERC20(
                loan.currency,
                msg.sender,
                feeRecipient,
                protocolFee
            );
        }

        // Return NFT to borrower
        IERC721(loan.nftContract).transferFrom(
            address(this),
            msg.sender,
            loan.tokenId
        );

        emit LoanRepaid(loanId, msg.sender, principal, interest, totalOwed);
    }

    /**
     * @dev Start refinance auction - only lender can call
     * Begins 10-minute Dutch auction starting at 0% APR rising to 1000%
     */
    function startRefinanceAuction(uint256 loanId) external nonReentrant {
        Loan storage loan = loans[loanId];
        require(loan.state == LoanState.Active, "Loan not active");
        require(loan.lender == msg.sender, "Not lender");

        loan.state = LoanState.Auction;
        loan.auctionStartTime = block.timestamp;

        emit RefinanceAuctionStarted(loanId, msg.sender, block.timestamp);
    }

    /**
     * @dev Refinance a loan during auction
     * New lender takes over at current auction rate or higher
     */
    function refinance(
        uint256 loanId,
        uint256 newInterestRateBps
    ) external nonReentrant {
        Loan storage loan = loans[loanId];
        require(loan.state == LoanState.Auction, "Not in auction");
        require(block.timestamp < loan.auctionStartTime + AUCTION_DURATION, "Auction ended");

        // Get current minimum rate from Dutch auction
        uint256 currentAuctionRate = getCurrentAuctionRate(loanId);
        require(newInterestRateBps >= currentAuctionRate, "Rate below auction minimum");

        // Calculate what's owed to old lender
        (uint256 principal, uint256 interest) = calculateOwed(loanId);
        uint256 totalOwed = principal + interest;

        address oldLender = loan.lender;

        // Update loan with new lender and rate
        loan.lender = msg.sender;
        loan.interestRateBps = newInterestRateBps;
        loan.startTime = block.timestamp; // Reset interest accrual
        loan.auctionStartTime = 0;
        loan.state = LoanState.Active;

        // New lender pays old lender
        CurrencyTransfer.transferERC20(
            loan.currency,
            msg.sender,
            oldLender,
            totalOwed
        );

        emit LoanRefinanced(loanId, oldLender, msg.sender, newInterestRateBps);
    }

    /**
     * @dev Seize collateral after auction ends with no refinancing
     */
    function seizeCollateral(uint256 loanId) external nonReentrant {
        Loan storage loan = loans[loanId];
        require(loan.state == LoanState.Auction, "Not in auction");
        require(block.timestamp >= loan.auctionStartTime + AUCTION_DURATION, "Auction not ended");

        loan.state = LoanState.Defaulted;
        delete nftToLoan[loan.nftContract][loan.tokenId];

        // Transfer NFT to lender
        IERC721(loan.nftContract).transferFrom(
            address(this),
            loan.lender,
            loan.tokenId
        );

        emit CollateralSeized(loanId, loan.lender, loan.nftContract, loan.tokenId);
    }

    // ============ View Functions ============

    /**
     * @dev Calculate current amount owed (principal + accrued interest)
     */
    function calculateOwed(uint256 loanId) public view returns (uint256 principal, uint256 interest) {
        Loan memory loan = loans[loanId];
        principal = loan.principal;
        
        uint256 elapsed = block.timestamp - loan.startTime;
        interest = (principal * loan.interestRateBps * elapsed) / (SECONDS_PER_YEAR * 10000);
    }

    /**
     * @dev Get current auction rate (Dutch auction: 0% → 1000% over 10 minutes)
     */
    function getCurrentAuctionRate(uint256 loanId) public view returns (uint256) {
        Loan memory loan = loans[loanId];
        if (loan.state != LoanState.Auction) return 0;
        if (loan.auctionStartTime == 0) return 0;

        uint256 elapsed = block.timestamp - loan.auctionStartTime;
        if (elapsed >= AUCTION_DURATION) {
            return MAX_AUCTION_APR;
        }

        // Linear interpolation: 0 → MAX_AUCTION_APR over AUCTION_DURATION
        return (MAX_AUCTION_APR * elapsed) / AUCTION_DURATION;
    }

    /**
     * @dev Get loan details
     */
    function getLoan(uint256 loanId) external view returns (Loan memory) {
        return loans[loanId];
    }

    /**
     * @dev Get loan by NFT
     */
    function getLoanByNFT(address nftContract, uint256 tokenId) external view returns (Loan memory) {
        uint256 loanId = nftToLoan[nftContract][tokenId];
        return loans[loanId];
    }

    /**
     * @dev Check loan health (time until potential default)
     */
    function getLoanHealth(uint256 loanId) external view returns (
        bool isActive,
        bool inAuction,
        uint256 auctionTimeRemaining,
        uint256 currentOwed,
        uint256 currentAuctionRate
    ) {
        Loan memory loan = loans[loanId];
        isActive = loan.state == LoanState.Active;
        inAuction = loan.state == LoanState.Auction;
        
        if (inAuction && loan.auctionStartTime > 0) {
            uint256 elapsed = block.timestamp - loan.auctionStartTime;
            auctionTimeRemaining = elapsed >= AUCTION_DURATION ? 0 : AUCTION_DURATION - elapsed;
            currentAuctionRate = getCurrentAuctionRate(loanId);
        }
        
        (uint256 principal, uint256 interest) = calculateOwed(loanId);
        currentOwed = principal + interest;
    }

    function totalLoans() external view returns (uint256) {
        return _nextLoanId;
    }

    function getNonce(address account) external view returns (uint256) {
        return nonces[account];
    }

    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    // ============ Admin Functions ============

    function setCurrencyApproval(address currency, bool approved) external onlyOwner {
        approvedCurrencies[currency] = approved;
        emit CurrencyApprovalUpdated(currency, approved);
    }

    function setProtocolFee(uint256 _protocolFeeBps) external onlyOwner {
        require(_protocolFeeBps <= 1000, "Fee too high"); // Max 10%
        protocolFeeBps = _protocolFeeBps;
    }

    function setFeeRecipient(address _feeRecipient) external onlyOwner {
        require(_feeRecipient != address(0), "Invalid recipient");
        feeRecipient = _feeRecipient;
    }

    // ============ ERC721 Receiver ============

    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure override returns (bytes4) {
        return this.onERC721Received.selector;
    }
}
