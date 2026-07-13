import { redirect } from 'react-router';
import { account, appwriteConfig, tablesDB } from './client';
import { ID, OAuthProvider, Query } from 'appwrite';

export const loginWithGoogle = async () => {
  try {
    account.createOAuth2Session({
      provider: OAuthProvider.Google,
      success: `${window.location.origin}/`,
      failure: `${window.location.origin}/404`,
    });
  } catch (error) {
    console.error('Error during OAuth2 Session Creation :', error);
    return null;
  }
};

export const logOutUser = async () => {
  try {
    await account.deleteSession({ sessionId: 'current' });
    return true;
  } catch (error) {
    console.error('Error during Logout :', error);
    return false;
  }
};

export const getUser = async () => {
  try {
    const user = await account.get();

    if (!user) return redirect('/sign-in');

    const { rows } = await tablesDB.listRows({
      databaseId: appwriteConfig.databaseId,
      tableId: appwriteConfig.userTableId,
      queries: [
        Query.equal('accountId', user.$id),
        Query.select(['name', 'email', 'imageUrl', 'joinedAt', 'accountId']),
      ],
    });

    return rows.length > 0 ? rows[0] : redirect('/sign-in');
  } catch (error) {
    console.error('Error fetching User :', error);
    return null;
  }
};

export const getGooglePicture = async (accessToken: string) => {
  try {
    const response = await fetch(
      'https://people.googleapis.com/v1/people/me?personFields=photos',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );

    if (!response.ok) {
      throw new Error('Failed to fetch Google Profile Picture');
    }

    const { photos } = await response.json();

    return photos?.[0]?.url || null;
  } catch (error) {
    console.error('Error fetching Google Picture :', error);
    return null;
  }
};

export const storeUserData = async () => {
  try {
    const user = await account.get();

    if (!user) throw new Error('User Not Found');

    const { providerAccessToken } =
      (await account.getSession({ sessionId: 'current' })) || {};

    const profilePicture = providerAccessToken
      ? await getGooglePicture(providerAccessToken)
      : null;

    const createdUser = await tablesDB.createRow({
      databaseId: appwriteConfig.databaseId,
      tableId: appwriteConfig.userTableId,
      rowId: ID.unique(),
      data: {
        accountId: user.$id,
        name: user.name,
        email: user.email,
        imageUrl: profilePicture || '',
        joinedAt: new Date().toISOString(),
      },
    });

    return createdUser;
  } catch (error) {
    console.error('Error storing User Data :', error);
    return null;
  }
};

export const getExistingUser = async (id: string) => {
  try {
    const { rows, total } = await tablesDB.listRows({
      databaseId: appwriteConfig.databaseId,
      tableId: appwriteConfig.userTableId,
      queries: [Query.equal('accountId', id)],
    });

    return total > 0 ? rows[0] : null;
  } catch (error) {
    console.error('Error fetching User :', error);
    return null;
  }
};
